"""Mission evaluation dispatch and deterministic Ansible YAML checks."""
import yaml

from .sandbox import SandboxExecutionError, SandboxUnavailable, run_python_in_sandbox


class EvaluationConfigurationError(Exception):
    pass


def _result(checks):
    score = min(100, sum(item["points"] for item in checks if item["passed"]))
    passed = bool(checks) and all(item["passed"] for item in checks)
    feedback = [
        f"{item['name']}: {item['message']}" for item in checks
    ]
    if passed:
        feedback.insert(0, "All evaluation checks passed. Mission completed!")
    else:
        feedback.insert(0, "Good attempt. Review the failed checks and submit an improved solution.")
    return {"passed": passed, "score": score, "checks": checks, "feedback": feedback}


def _check(name, points, passed, success, failure):
    return {
        "name": name,
        "points": int(points),
        "passed": bool(passed),
        "message": success if passed else failure,
    }


def evaluate_ansible_playbook(submission, config):
    """Safely parse YAML and inspect Ansible playbook structure; never run it."""
    if len(submission.encode("utf-8")) > 30_000:
        return {"passed": False, "score": 0, "checks": [], "feedback": ["Keep the playbook under 30 KB."]}

    try:
        document = yaml.safe_load(submission)
    except yaml.YAMLError as exc:
        problem = getattr(exc, "problem", None) or "Invalid YAML syntax."
        return {"passed": False, "score": 0, "checks": [], "feedback": [f"YAML error: {str(problem)[:180]}"]}

    criteria = config.get("criteria", [])
    rules = config.get("rules", {})
    checks = []
    is_play_list = isinstance(document, list) and bool(document) and all(isinstance(play, dict) for play in document)
    plays = document if is_play_list else []
    tasks = []
    for play in plays:
        play_tasks = play.get("tasks", [])
        if isinstance(play_tasks, list):
            tasks.extend(task for task in play_tasks if isinstance(task, dict))

    module_tasks = []
    for task in tasks:
        for key, value in task.items():
            if key in _TASK_META_KEYS:
                continue
            if isinstance(value, (dict, str, list, bool)):
                module_tasks.append((key.lower(), value, task))

    def add(check_id, passed, success, failure):
        item = next((entry for entry in criteria if entry.get("id") == check_id), None)
        if item:
            checks.append(_check(item.get("label", check_id), item.get("points", 0), passed, success, failure))

    required_hosts = rules.get("required_hosts", "routers")
    add(
        "playbook_list", is_play_list,
        "The playbook is a YAML list of plays.",
        "Start the file with a YAML list containing at least one play.",
    )
    add(
        "hosts_match", any(str(play.get("hosts", "")) == required_hosts for play in plays),
        f"A play targets the '{required_hosts}' inventory group.",
        f"Set hosts: {required_hosts} on one of your plays.",
    )
    add(
        "gather_facts_disabled", any(play.get("gather_facts") is False for play in plays),
        "Generic fact gathering is disabled for network devices.",
        "Add gather_facts: false to the network-device play.",
    )
    add(
        "network_cli_connection",
        any(play.get("connection") in ("ansible.netcommon.network_cli", "network_cli") for play in plays),
        "The play uses the network_cli connection.",
        "Set connection: ansible.netcommon.network_cli for the network-device play.",
    )
    add(
        "named_tasks", bool(tasks) and all(isinstance(task.get("name"), str) and task["name"].strip() for task in tasks),
        "Every task has a descriptive name.",
        "Give every task a non-empty name so the playbook is understandable.",
    )

    cli_command_tasks = [
        (module, value, task)
        for module, value, task in module_tasks
        if module in ("ansible.netcommon.cli_command", "cli_command")
    ]
    add(
        "uses_cli_command", bool(cli_command_tasks),
        "The playbook uses cli_command to run a network CLI command.",
        "Add a task using ansible.netcommon.cli_command.",
    )
    command_registered = any(
        isinstance(task.get("register"), str) and task.get("register", "").strip()
        for _, _, task in cli_command_tasks
    )
    add(
        "registers_output", command_registered,
        "The CLI command output is registered for later use.",
        "Add register: command_output to the cli_command task.",
    )
    registered_names = {
        task.get("register") for _, _, task in cli_command_tasks if isinstance(task.get("register"), str)
    }
    displays_output = any(
        module in ("ansible.builtin.debug", "debug")
        and isinstance(value, dict)
        and isinstance(value.get("var"), str)
        and value.get("var") in registered_names
        for module, value, _task in module_tasks
    )
    add(
        "displays_registered_output", displays_output,
        "A debug task displays the registered command output.",
        "Add an ansible.builtin.debug task that displays your registered command output.",
    )

    config_modules = [
        (module, value, task)
        for module, value, task in module_tasks
        if module in ("cisco.ios.ios_config", "ios_config", "ansible.netcommon.cli_config", "cli_config")
    ]
    add(
        "uses_config_module", bool(config_modules),
        "The playbook uses a network configuration module.",
        "Use cisco.ios.ios_config or ansible.netcommon.cli_config for configuration changes.",
    )
    uses_lines = any(isinstance(value, dict) and isinstance(value.get("lines"), list) and value["lines"] for _, value, _ in config_modules)
    add(
        "uses_lines", uses_lines,
        "Configuration lines are supplied as a structured list.",
        "Provide a non-empty lines list to the configuration module.",
    )
    uses_save_when = any(isinstance(value, dict) and value.get("save_when") == "modified" for _, value, _ in config_modules)
    add(
        "save_when_modified", uses_save_when,
        "The configuration is saved only when a change is made.",
        "Set save_when: modified on the ios_config task.",
    )

    unsafe_modules = {"command", "ansible.builtin.command", "shell", "ansible.builtin.shell", "raw", "script"}
    uses_unsafe_module = any(module in unsafe_modules for module, _, _ in module_tasks)
    add(
        "avoids_raw_command", not uses_unsafe_module,
        "No raw command or shell task is used for configuration management.",
        "Avoid command/shell for this task; use an idempotent network module instead.",
    )

    # A malformed but parseable object receives failing checks rather than a server error.
    return _result(checks)


_TASK_META_KEYS = {
    "name", "when", "register", "vars", "tags", "become", "become_user",
    "become_method", "changed_when", "failed_when", "ignore_errors", "notify",
    "delegate_to", "loop", "with_items", "until", "retries", "delay", "environment",
    "args", "no_log", "check_mode", "throttle", "run_once",
}


def evaluate_submission(mission, submission):
    config = mission.evaluation_config or {}
    engine = config.get("engine")

    if engine == "python_function":
        function_name = config.get("function_name")
        test_cases = config.get("test_cases", [])
        if not function_name or not isinstance(test_cases, list) or not test_cases:
            raise EvaluationConfigurationError("This Python mission is missing its evaluator configuration.")
        return run_python_in_sandbox(submission, function_name, test_cases)

    if engine == "ansible_playbook":
        return evaluate_ansible_playbook(submission, config)

    raise EvaluationConfigurationError("This mission does not have an active evaluator yet.")
