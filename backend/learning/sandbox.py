"""Runner for learner Python submissions.

The Django process never executes submitted code in its own interpreter. Two
isolation modes are supported, chosen by NETQUEST_EVALUATOR_MODE:

- "docker" (default): each submission runs in a short-lived, network-disabled,
  read-only, non-root container. This is the strong boundary for untrusted code.
- "subprocess": the same evaluator (runner.py) runs as an isolated child process
  (`python -I`) with CPU/memory/file resource limits and the evaluator's own
  restricted builtins. This needs no Docker daemon, so it can run on a plain PaaS
  host. It is a WEAKER boundary (a determined sandbox escape could reach the host
  process's environment and network) and is intended only for trusted, invited
  testers — not an anonymous public deployment. Keep secrets minimal in that mode.

See README.md / DEPLOY.md before exposing either mode to the public internet.
"""
import json
import os
import subprocess
import sys
import uuid
from pathlib import Path

# runner.py lives in the evaluator/ directory at the repo root; in a container
# it is copied to a fixed path and NETQUEST_RUNNER_PATH points at it.
_DEFAULT_RUNNER = Path(__file__).resolve().parents[2] / "evaluator" / "runner.py"


class SandboxUnavailable(Exception):
    """Raised when the configured evaluator image or Docker runtime is absent."""


class SandboxExecutionError(Exception):
    """Raised when the sandbox cannot return a valid evaluation result."""


def _parse_result(stdout):
    try:
        result = json.loads(stdout)
    except (json.JSONDecodeError, TypeError) as exc:
        raise SandboxExecutionError("The isolated evaluator returned an invalid response.") from exc
    if not isinstance(result, dict) or not isinstance(result.get("checks"), list):
        raise SandboxExecutionError("The isolated evaluator returned an incomplete response.")
    return result


def run_python_in_sandbox(code, function_name, test_cases):
    """Grade a Python submission in the configured isolation mode."""
    mode = os.environ.get("NETQUEST_EVALUATOR_MODE", "docker").strip().lower()
    if mode == "subprocess":
        return _run_in_subprocess(code, function_name, test_cases)
    return _run_in_docker(code, function_name, test_cases)


def _resource_limits():
    """preexec_fn for the subprocess runner: cap CPU, memory, file size, cores."""
    import resource  # POSIX only; imported here so non-POSIX dev still imports module

    resource.setrlimit(resource.RLIMIT_CPU, (6, 6))
    resource.setrlimit(resource.RLIMIT_FSIZE, (1 * 1024 * 1024, 1 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    try:
        mem = 300 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (mem, mem))
    except (ValueError, OSError):  # RLIMIT_AS is unreliable on some platforms (e.g. macOS)
        pass
    os.setsid()  # detach from the server's process group so signals don't leak


def _run_in_subprocess(code, function_name, test_cases):
    runner = os.environ.get("NETQUEST_RUNNER_PATH", str(_DEFAULT_RUNNER))
    if not os.path.exists(runner):
        raise SandboxUnavailable("The evaluator runner is missing on this host.")
    timeout_seconds = float(os.environ.get("NETQUEST_EVALUATOR_TIMEOUT", "8"))
    payload = json.dumps({"code": code, "function_name": function_name, "test_cases": test_cases})
    if len(payload.encode("utf-8")) > 96_000:
        raise SandboxExecutionError("Submission is too large for this evaluator.")
    try:
        completed = subprocess.run(
            [sys.executable, "-I", runner],
            input=payload,
            text=True,
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
            preexec_fn=_resource_limits,
            env={"PATH": "/usr/bin:/bin", "LC_ALL": "C.UTF-8", "LANG": "C.UTF-8"},
        )
    except subprocess.TimeoutExpired:
        raise SandboxExecutionError(
            "The evaluation took too long. Check for an infinite loop and try again."
        )
    if completed.returncode != 0 and not completed.stdout.strip():
        raise SandboxExecutionError("The isolated evaluator could not complete the submission.")
    return _parse_result(completed.stdout)


def _run_in_docker(code, function_name, test_cases):
    image = os.environ.get("NETQUEST_EVALUATOR_IMAGE", "netquest-python-evaluator:local")
    timeout_seconds = float(os.environ.get("NETQUEST_EVALUATOR_TIMEOUT", "8"))
    container_name = f"netquest-eval-{uuid.uuid4().hex[:12]}"
    payload = json.dumps({
        "code": code,
        "function_name": function_name,
        "test_cases": test_cases,
    })
    if len(payload.encode("utf-8")) > 96_000:
        raise SandboxExecutionError("Submission is too large for this evaluator.")

    command = [
        "docker", "run", "--rm", "--interactive", "--name", container_name,
        "--pull=never", "--network=none",
        "--cpus=0.50", "--memory=128m", "--memory-swap=128m", "--pids-limit=32",
        "--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,size=8m",
        "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--user=65534:65534", "--env", "HOME=/tmp",
        "--env", "PYTHONDONTWRITEBYTECODE=1", image,
    ]
    try:
        completed = subprocess.run(
            command,
            input=payload,
            text=True,
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
    except FileNotFoundError as exc:
        raise SandboxUnavailable(
            "Docker is not installed or is not available on the Django backend PATH. "
            "Build the NetQuest evaluator image and start Docker Desktop."
        ) from exc
    except subprocess.TimeoutExpired:
        _cleanup_container(container_name)
        raise SandboxExecutionError(
            "The evaluation took too long. Check for an infinite loop and try again."
        )

    if completed.returncode != 0:
        details = (completed.stderr or completed.stdout or "Docker evaluator failed.").strip()
        if "No such image" in details or "pull access denied" in details:
            raise SandboxUnavailable(
                "The NetQuest evaluator image is missing. Build it with: "
                "docker build -t netquest-python-evaluator:local ./evaluator"
            )
        if "Cannot connect to the Docker daemon" in details or "error during connect" in details:
            raise SandboxUnavailable("Docker Desktop is not running. Start Docker and try again.")
        raise SandboxExecutionError("The isolated evaluator could not complete the submission.")

    return _parse_result(completed.stdout)


def _cleanup_container(container_name):
    try:
        subprocess.run(
            ["docker", "rm", "--force", container_name],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired):
        pass
