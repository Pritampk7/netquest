"""Small, dependency-free evaluator entrypoint for the NetQuest Docker image.

The image should be run with no network, no capabilities, a read-only root FS,
strict CPU/memory/PID limits, and a non-root UID. The restricted builtins are
an additional guard, not a substitute for container/VM isolation.
"""
import contextlib
import io
import json
import signal
import sys

MAX_INPUT_BYTES = 96_000
MAX_CODE_BYTES = 20_000
MAX_TESTS = 25

SAFE_BUILTINS = {
    "abs": abs,
    "all": all,
    "any": any,
    "bool": bool,
    "dict": dict,
    "enumerate": enumerate,
    "Exception": Exception,
    "filter": filter,
    "float": float,
    "int": int,
    "isinstance": isinstance,
    "iter": iter,
    "KeyError": KeyError,
    "len": len,
    "list": list,
    "map": map,
    "max": max,
    "min": min,
    "next": next,
    "print": print,
    "range": range,
    "reversed": reversed,
    "round": round,
    "set": set,
    "sorted": sorted,
    "str": str,
    "sum": sum,
    "tuple": tuple,
    "type": type,
    "ValueError": ValueError,
    "zip": zip,
}


class EvaluationTimeout(Exception):
    pass


def timeout_handler(_signum, _frame):
    raise EvaluationTimeout()


def fail(message):
    json.dump({"passed": False, "score": 0, "checks": [], "feedback": [message]}, sys.stdout)
    sys.stdout.write("\n")
    return 0


def main():
    raw = sys.stdin.read(MAX_INPUT_BYTES + 1)
    if len(raw.encode("utf-8")) > MAX_INPUT_BYTES:
        return fail("Submission payload is too large.")
    try:
        request = json.loads(raw)
    except json.JSONDecodeError:
        return fail("The evaluator received an invalid request.")

    code = request.get("code", "") if isinstance(request, dict) else ""
    function_name = request.get("function_name", "") if isinstance(request, dict) else ""
    test_cases = request.get("test_cases", []) if isinstance(request, dict) else []
    if not isinstance(code, str) or len(code.encode("utf-8")) > MAX_CODE_BYTES:
        return fail("Keep your solution under 20 KB.")
    if not isinstance(function_name, str) or not function_name.isidentifier():
        return fail("The mission evaluator is not configured correctly.")
    if not isinstance(test_cases, list) or not test_cases or len(test_cases) > MAX_TESTS:
        return fail("The mission test configuration is invalid.")

    namespace = {"__builtins__": SAFE_BUILTINS, "__name__": "learner_solution"}
    captured_output = io.StringIO()
    try:
        signal.signal(signal.SIGALRM, timeout_handler)
        signal.alarm(4)
        with contextlib.redirect_stdout(captured_output):
            exec(compile(code, "<netquest-submission>", "exec"), namespace, namespace)
        function = namespace.get(function_name)
        if not callable(function):
            signal.alarm(0)
            return fail(f"Define a function named {function_name}.")

        checks = []
        score = 0
        for case in test_cases:
            name = str(case.get("name", "Hidden test"))[:100]
            points = max(0, min(100, int(case.get("points", 0))))
            args = case.get("args", [])
            kwargs = case.get("kwargs", {})
            expected = case.get("expected")
            passed = False
            try:
                if not isinstance(args, list) or not isinstance(kwargs, dict):
                    raise ValueError("Invalid grader input")
                with contextlib.redirect_stdout(captured_output):
                    actual = function(*args, **kwargs)
                passed = actual == expected
                message = "Passed" if passed else "Expected output did not match for this case."
            except EvaluationTimeout:
                raise
            except BaseException as exc:
                message = f"Your function raised {type(exc).__name__}. Check how it handles the input."
            checks.append({"name": name, "points": points, "passed": passed, "message": message})
            if passed:
                score += points

        signal.alarm(0)
        score = min(100, score)
        all_passed = all(item["passed"] for item in checks)
        feedback = [
            f"{item['name']}: {item['message']}" for item in checks
        ]
        if all_passed:
            feedback.insert(0, "All test cases passed. Nice work!")
        else:
            feedback.insert(0, "Some test cases still need attention. Review the failed checks and try again.")
        json.dump({"passed": all_passed, "score": score, "checks": checks, "feedback": feedback}, sys.stdout)
        sys.stdout.write("\n")
        return 0
    except EvaluationTimeout:
        signal.alarm(0)
        return fail("The solution exceeded the 4-second execution limit. Check for an infinite loop.")
    except SyntaxError as exc:
        signal.alarm(0)
        return fail(f"Syntax error on line {exc.lineno or '?'}: {exc.msg}")
    except BaseException:
        signal.alarm(0)
        return fail("The solution could not be evaluated. Check the function definition and syntax.")


if __name__ == "__main__":
    raise SystemExit(main())
