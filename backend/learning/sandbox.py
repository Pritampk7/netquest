"""Docker-backed runner for learner Python submissions.

The Django process never executes submitted code. It passes a bounded JSON
payload to a short-lived, network-disabled container. This is a development
MVP isolation layer, not a hardened multi-tenant hostile-code boundary; see
README.md before exposing it to the public internet.
"""
import json
import os
import subprocess
import uuid


class SandboxUnavailable(Exception):
    """Raised when the configured evaluator image or Docker runtime is absent."""


class SandboxExecutionError(Exception):
    """Raised when the sandbox cannot return a valid evaluation result."""


def run_python_in_sandbox(code, function_name, test_cases):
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

    try:
        result = json.loads(completed.stdout)
    except (json.JSONDecodeError, TypeError) as exc:
        raise SandboxExecutionError("The isolated evaluator returned an invalid response.") from exc

    if not isinstance(result, dict) or not isinstance(result.get("checks"), list):
        raise SandboxExecutionError("The isolated evaluator returned an incomplete response.")
    return result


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
