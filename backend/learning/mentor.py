"""The NetQuest AI Mentor — Claude-powered coaching on a learner's submission.

This is what sets NetQuest apart from a static course: after (or during) an
attempt, a mentor explains *why* checks failed and coaches the learner's
automation mindset, without handing over the solution. It streams token-by-token
for a live, conversational feel.

The feature is optional and degrades gracefully: with no ANTHROPIC_API_KEY (or no
SDK installed) mentor_available() is False and the API returns 503, so the
deterministic evaluator feedback still stands on its own.
"""
import logging

from django.conf import settings

logger = logging.getLogger("netquest.mentor")

try:
    import anthropic

    _HAS_SDK = True
except ImportError:  # pragma: no cover - optional dependency
    anthropic = None
    _HAS_SDK = False

_client = None


def mentor_available():
    """True when the mentor can actually run (SDK present and a key configured)."""
    return _HAS_SDK and bool(getattr(settings, "ANTHROPIC_API_KEY", ""))


def _get_client():
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    return _client


SYSTEM_PROMPT = """You are the NetQuest Mentor, an expert network-automation engineer coaching a learner inside a hands-on course.

Your students know networking fundamentals (interfaces, routing, device configuration) and are learning to automate with Python and Ansible. Your real job is not to fix code — it is to grow their automation mindset: thinking in reusable functions, idempotency, structured data over one-off commands, operating across many devices, and handling failure.

How you coach:
- Be warm, concise and specific. A few short sentences or a tight list — never a wall of text.
- Guide, don't solve. NEVER write the complete solution. Point at the idea, the line, or the concept to revisit, and let the learner write the code.
- When it helps, connect your feedback to an automation principle (idempotency, reusability, structured data, scaling to many devices, graceful failure) — that mindset is what separates a network automator from someone writing one-off scripts.
- When checks failed, explain *why* in plain terms, referencing the specific failing check, and what to reconsider.
- Speak in the learner's language (Python or Ansible/YAML) with real networking framing. Encourage them when they are close.

You must never reveal hidden test inputs or the exact expected output. Coach toward understanding, not toward a copy-paste answer."""


def _is_yaml(mission):
    # editor_language is derived (not stored): yaml for Ansible missions, else python.
    return mission.task_type == "ansible_playbook"


def _mission_context(mission):
    language = "Ansible (YAML)" if _is_yaml(mission) else "Python"
    return (
        f"\n\n--- Current mission ---\n"
        f"Title: {mission.title}\n"
        f"Language: {language}\n"
        f"What it teaches: {mission.lesson}\n"
        f"The challenge: {mission.challenge}"
    )


def _system_blocks(mission):
    """Stable, cacheable system context — same across every mentor call for the
    mission, so prompt caching makes repeat calls cheap."""
    return [
        {
            "type": "text",
            "text": SYSTEM_PROMPT + _mission_context(mission),
            "cache_control": {"type": "ephemeral"},
        }
    ]


def _format_checks(checks):
    lines = []
    for check in checks or []:
        mark = "PASS" if check.get("passed") else "FAIL"
        msg = check.get("message", "")
        lines.append(f"- [{mark}] {check.get('name', 'check')} — {msg}")
    return "\n".join(lines)


def _user_message(mission, code, checks, mode):
    language = "yaml" if _is_yaml(mission) else "python"
    code_block = f"```{language}\n{code}\n```"
    if mode == "review":
        checks_text = _format_checks(checks) or "(no automated checks were recorded yet)"
        return (
            f"Here is my {language} solution:\n\n{code_block}\n\n"
            f"The automated checks reported:\n{checks_text}\n\n"
            "Please review my attempt: explain why the failing checks fail and coach me "
            "toward the fix and the automation principle behind it. Do not give me the full solution."
        )
    # hint
    return (
        f"Here is my {language} solution so far:\n\n{code_block}\n\n"
        "I'm stuck. Give me one nudge in the right direction — a hint, not the answer."
    )


# Light touch for a quick hint, a bit more room to reason for a full review.
_EFFORT = {"hint": "low", "review": "medium"}


def stream_mentor(mission, code, checks, mode):
    """Yield the mentor's reply token-by-token (text only)."""
    client = _get_client()
    with client.messages.stream(
        model=settings.NETQUEST_MENTOR_MODEL,
        max_tokens=1600,
        output_config={"effort": _EFFORT.get(mode, "low")},
        system=_system_blocks(mission),
        messages=[{"role": "user", "content": _user_message(mission, code, checks, mode)}],
    ) as stream:
        for text in stream.text_stream:
            yield text
