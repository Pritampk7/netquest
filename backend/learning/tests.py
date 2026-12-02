import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from .evaluators import evaluate_ansible_playbook
from .models import (
    GitLevelCompletion,
    Learner,
    Mission,
    MissionAttempt,
    SkillProgress,
    Submission,
    Track,
)

User = get_user_model()
VALID_LOOP = '''def get_up_interfaces(interfaces):
    result = []
    for interface in interfaces:
        if interface["status"] == "up":
            result.append(interface["name"])
    return result
'''
VALID_ANSIBLE = '''- name: Collect router version
  hosts: routers
  gather_facts: false
  connection: ansible.netcommon.network_cli
  tasks:
    - name: Run show version
      ansible.netcommon.cli_command:
        command: show version
      register: command_output
    - name: Display command output
      ansible.builtin.debug:
        var: command_output
'''


def python_config():
    cases = [
        {"name": "Mixed states", "points": 60, "args": [[{"name": "Gi0/0", "status": "up"}, {"name": "Gi0/1", "status": "down"}]], "expected": ["Gi0/0"]},
        {"name": "Empty input", "points": 40, "args": [[]], "expected": []},
    ]
    return {
        "engine": "python_function",
        "function_name": "get_up_interfaces",
        "test_cases": cases,
        "criteria": [{"id": "a", "label": "Mixed states", "points": 60}, {"id": "b", "label": "Empty input", "points": 40}],
        "skill_slug": "python-fundamentals",
        "skill_title": "Python fundamentals",
        "skill_gain": 10,
    }


def passed_python_result():
    checks = [
        {"name": "Mixed states", "points": 60, "passed": True, "message": "Passed"},
        {"name": "Empty input", "points": 40, "passed": True, "message": "Passed"},
    ]
    return {"passed": True, "score": 100, "checks": checks, "feedback": ["All test cases passed."]}


class NetQuestPhaseTwoTests(TestCase):
    def setUp(self):
        self.track = Track.objects.create(
            slug="beginner", title="Beginner", level="beginner", order=1
        )
        self.first_mission = Mission.objects.create(
            track=self.track,
            slug="python-up-interfaces",
            day_number=1,
            title="Find the interfaces that are up",
            summary="Filter interface data.",
            task_type="python_function",
            evaluation_config=python_config(),
            xp_reward=100,
        )
        self.second_mission = Mission.objects.create(
            track=self.track,
            slug="python-dictionaries",
            day_number=2,
            title="Build a device inventory",
            summary="Use dictionaries.",
            task_type="python_function",
            evaluation_config=python_config(),
            xp_reward=100,
        )

    def register(self, name, email):
        response = self.client.post(
            "/api/auth/register/",
            data=json.dumps({"name": name, "email": email, "password": "NetQuest!2026"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_mission_unlocks_are_per_learner(self, sandbox):
        sandbox.return_value = passed_python_result()
        self.register("Ada Lovelace", "ada@example.com")
        first_dashboard = self.client.get("/api/dashboard/").json()
        first_track = first_dashboard["tracks"][0]
        self.assertEqual(first_track["missions"][0]["status"], "available")
        self.assertEqual(first_track["missions"][1]["status"], "locked")

        response = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": VALID_LOOP}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        updated = self.client.get("/api/dashboard/").json()
        self.assertEqual(updated["tracks"][0]["missions"][0]["status"], "completed")
        self.assertEqual(updated["tracks"][0]["missions"][1]["status"], "available")

        self.client.post("/api/auth/logout/", data="{}", content_type="application/json")
        self.register("Grace Hopper", "grace@example.com")
        grace_dashboard = self.client.get("/api/dashboard/").json()
        grace_missions = grace_dashboard["tracks"][0]["missions"]
        self.assertEqual(grace_missions[0]["status"], "available")
        self.assertEqual(grace_missions[1]["status"], "locked")

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_repeat_successful_submission_does_not_award_xp_twice(self, sandbox):
        sandbox.return_value = passed_python_result()
        self.register("Ada Lovelace", "ada@example.com")
        first = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": VALID_LOOP}),
            content_type="application/json",
        )
        second = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": VALID_LOOP}),
            content_type="application/json",
        )
        learner = Learner.objects.get(user__email="ada@example.com")
        attempt = MissionAttempt.objects.get(learner=learner, mission=self.first_mission)
        self.assertEqual(first.status_code, 200)
        # Submit now returns a grading job; in eager mode (no broker) the result
        # is graded inline and carried under "result".
        self.assertEqual(first.json()["result"]["xp_awarded"], 100)
        self.assertEqual(second.json()["result"]["xp_awarded"], 0)
        self.assertTrue(second.json()["result"]["already_completed"])
        self.assertEqual(learner.total_xp, 100)
        self.assertEqual(attempt.xp_awarded, 100)
        self.assertEqual(attempt.attempts_count, 2)
        self.assertEqual(SkillProgress.objects.get(learner=learner, slug="python-fundamentals").score, 10)

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_locked_mission_is_rejected_before_evaluator_runs(self, sandbox):
        self.register("Ada Lovelace", "ada@example.com")
        detail = self.client.get("/api/missions/python-dictionaries/")
        submit = self.client.post(
            "/api/missions/python-dictionaries/submit/",
            data=json.dumps({"code": "def get_up_interfaces(items): return []"}),
            content_type="application/json",
        )
        self.assertEqual(detail.status_code, 403)
        self.assertEqual(submit.status_code, 403)
        sandbox.assert_not_called()

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_partial_scores_are_kept_as_best_score(self, sandbox):
        self.register("Ada Lovelace", "ada@example.com")
        sandbox.return_value = {
            "passed": False, "score": 60,
            "checks": [{"name": "Mixed states", "points": 60, "passed": True, "message": "Passed"}],
            "feedback": ["One case passed."],
        }
        first = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": "def get_up_interfaces(items): return []"}),
            content_type="application/json",
        )
        sandbox.return_value = {
            "passed": False, "score": 40,
            "checks": [{"name": "Empty input", "points": 40, "passed": True, "message": "Passed"}],
            "feedback": ["Another case passed."],
        }
        second = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": "def get_up_interfaces(items): return []"}),
            content_type="application/json",
        )
        learner = Learner.objects.get(user__email="ada@example.com")
        attempt = MissionAttempt.objects.get(learner=learner, mission=self.first_mission)
        self.assertEqual(first.json()["result"]["score"], 60)
        self.assertEqual(second.json()["result"]["score"], 40)
        self.assertEqual(attempt.score, 60)
        self.assertEqual(learner.total_xp, 0)

    def test_mission_detail_does_not_expose_private_test_cases(self):
        self.register("Ada Lovelace", "ada@example.com")
        response = self.client.get("/api/missions/python-up-interfaces/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("evaluation_criteria", response.json())
        self.assertNotIn("test_cases", response.content.decode("utf-8"))
        self.assertNotIn("expected", response.content.decode("utf-8"))

    def test_dashboard_requires_authentication(self):
        response = self.client.get("/api/dashboard/")
        self.assertEqual(response.status_code, 401)

    def test_leaderboard_uses_real_learners(self):
        self.register("Ada Lovelace", "ada@example.com")
        self.client.post("/api/auth/logout/", data="{}", content_type="application/json")
        self.register("Grace Hopper", "grace@example.com")
        board = self.client.get("/api/dashboard/").json()["leaderboard"]
        self.assertEqual(len(board), 2)
        self.assertEqual({row["name"] for row in board}, {"Ada Lovelace", "Grace Hopper"})

    def test_csrf_is_required_for_registration(self):
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.get("/api/auth/csrf/")
        token = csrf_client.cookies["csrftoken"].value
        response = csrf_client.post(
            "/api/auth/register/",
            data=json.dumps({"name": "Ada Lovelace", "email": "ada@example.com", "password": "NetQuest!2026"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 201, response.content)


class AnsibleEvaluatorTests(TestCase):
    def setUp(self):
        self.show_version_config = {
            "criteria": [
                {"id": "playbook_list", "label": "Valid YAML list", "points": 10},
                {"id": "hosts_match", "label": "Targets routers", "points": 10},
                {"id": "gather_facts_disabled", "label": "Disables fact gathering", "points": 10},
                {"id": "network_cli_connection", "label": "Uses network_cli", "points": 10},
                {"id": "named_tasks", "label": "Names tasks", "points": 10},
                {"id": "uses_cli_command", "label": "Uses cli_command", "points": 20},
                {"id": "registers_output", "label": "Registers output", "points": 15},
                {"id": "displays_registered_output", "label": "Displays output", "points": 15},
            ],
            "rules": {"required_hosts": "routers"},
        }

    def test_valid_network_playbook_passes_all_structural_checks(self):
        result = evaluate_ansible_playbook(VALID_ANSIBLE, self.show_version_config)
        self.assertTrue(result["passed"])
        self.assertEqual(result["score"], 100)
        self.assertEqual(len(result["checks"]), 8)

    def test_yaml_syntax_error_returns_actionable_feedback(self):
        result = evaluate_ansible_playbook("- name: broken\n  tasks: [", self.show_version_config)
        self.assertFalse(result["passed"])
        self.assertEqual(result["score"], 0)
        self.assertIn("YAML error", result["feedback"][0])

    def test_missing_connection_and_cli_task_get_partial_score(self):
        playbook = '''- name: Bad play\n  hosts: routers\n  gather_facts: false\n  tasks:\n    - name: Print hello\n      ansible.builtin.debug:\n        msg: hello\n'''
        result = evaluate_ansible_playbook(playbook, self.show_version_config)
        self.assertFalse(result["passed"])
        self.assertGreater(result["score"], 0)
        self.assertLess(result["score"], 100)

    def test_submission_size_is_limited(self):
        result = evaluate_ansible_playbook("#" + ("x" * 30_001), self.show_version_config)
        self.assertFalse(result["passed"])
        self.assertEqual(result["score"], 0)


class AnsibleIdempotencyEvaluatorTests(TestCase):
    def setUp(self):
        self.criteria = [
            {"id": "playbook_list", "label": "Valid YAML", "points": 10},
            {"id": "hosts_match", "label": "Hosts", "points": 10},
            {"id": "gather_facts_disabled", "label": "Facts disabled", "points": 10},
            {"id": "named_tasks", "label": "Task names", "points": 10},
            {"id": "uses_config_module", "label": "Config module", "points": 20},
            {"id": "uses_lines", "label": "Lines", "points": 15},
            {"id": "save_when_modified", "label": "Save when modified", "points": 15},
            {"id": "avoids_raw_command", "label": "No raw command", "points": 10},
        ]

    def test_idempotent_ios_config_playbook_passes(self):
        playbook = "\n".join([
            "- name: Configure the router",
            "  hosts: routers",
            "  gather_facts: false",
            "  tasks:",
            "    - name: Configure loopback description",
            "      cisco.ios.ios_config:",
            "        lines:",
            "          - description Managed by NetQuest",
            "        save_when: modified",
        ])
        result = evaluate_ansible_playbook(playbook, {"criteria": self.criteria, "rules": {"required_hosts": "routers"}})
        self.assertTrue(result["passed"])
        self.assertEqual(result["score"], 100)

    def test_idempotency_check_rejects_command_module(self):
        playbook = "\n".join([
            "- name: Configure the router",
            "  hosts: routers",
            "  gather_facts: false",
            "  tasks:",
            "    - name: Push config with a raw command",
            "      ansible.builtin.command:",
            "        cmd: configure terminal",
        ])
        result = evaluate_ansible_playbook(playbook, {"criteria": self.criteria, "rules": {"required_hosts": "routers"}})
        self.assertFalse(result["passed"])
        unsafe = next(check for check in result["checks"] if check["name"] == "No raw command")
        self.assertFalse(unsafe["passed"])


class AsyncGradingAndMentorTests(TestCase):
    """Covers the B1 async grading job + poll endpoint and the B2 mentor gate."""

    def setUp(self):
        self.track = Track.objects.create(
            slug="beginner", title="Beginner", level="beginner", order=1
        )
        self.mission = Mission.objects.create(
            track=self.track,
            slug="python-up-interfaces",
            day_number=1,
            title="Find the interfaces that are up",
            summary="Filter interface data.",
            task_type="python_function",
            evaluation_config=python_config(),
            xp_reward=100,
        )

    def register(self, name, email):
        response = self.client.post(
            "/api/auth/register/",
            data=json.dumps({"name": name, "email": email, "password": "NetQuest!2026"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 201, response.content)

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_submit_creates_submission_job_and_poll_returns_result(self, sandbox):
        sandbox.return_value = passed_python_result()
        self.register("Ada Lovelace", "ada@example.com")
        resp = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": VALID_LOOP}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("submission_id", data)
        self.assertEqual(data["status"], "done")  # eager: graded inline
        self.assertTrue(data["result"]["passed"])

        sub = Submission.objects.get(pk=data["submission_id"])
        self.assertEqual(sub.status, Submission.STATUS_DONE)
        self.assertEqual(sub.result["xp_awarded"], 100)

        poll = self.client.get(f"/api/submissions/{sub.id}/")
        self.assertEqual(poll.status_code, 200)
        self.assertEqual(poll.json()["status"], "done")
        self.assertTrue(poll.json()["result"]["passed"])

    @patch("learning.evaluators.run_python_in_sandbox")
    def test_cannot_poll_another_learners_submission(self, sandbox):
        sandbox.return_value = passed_python_result()
        self.register("Ada Lovelace", "ada@example.com")
        resp = self.client.post(
            "/api/missions/python-up-interfaces/submit/",
            data=json.dumps({"code": VALID_LOOP}),
            content_type="application/json",
        )
        sid = resp.json()["submission_id"]
        self.client.post("/api/auth/logout/", content_type="application/json")
        self.register("Grace Hopper", "grace@example.com")
        poll = self.client.get(f"/api/submissions/{sid}/")
        self.assertEqual(poll.status_code, 404)

    def test_mission_detail_reports_mentor_disabled(self):
        self.register("Ada Lovelace", "ada@example.com")
        detail = self.client.get("/api/missions/python-up-interfaces/").json()
        self.assertFalse(detail["mentor_enabled"])

    def test_mentor_endpoint_returns_503_when_disabled(self):
        self.register("Ada Lovelace", "ada@example.com")
        resp = self.client.post(
            "/api/missions/python-up-interfaces/mentor/",
            data=json.dumps({"mode": "hint", "code": "def f():\n    pass\n"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 503)

    @patch("learning.views.stream_mentor")
    @patch("learning.views.mentor_available")
    def test_mentor_streams_tokens_when_enabled(self, available, stream):
        available.return_value = True
        stream.return_value = iter(["Think about ", "idempotency."])
        self.register("Ada Lovelace", "ada@example.com")
        resp = self.client.post(
            "/api/missions/python-up-interfaces/mentor/",
            data=json.dumps({"mode": "hint", "code": "def f():\n    pass\n"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "text/event-stream")
        body = b"".join(resp.streaming_content).decode()
        self.assertIn("Think about ", body)
        self.assertIn("idempotency.", body)
        self.assertIn('"type": "done"', body)


class GitTrackXpTests(TestCase):
    """The gamified Git track awards XP into the shared economy, once per level."""

    def register(self, name="Ada Lovelace", email="ada@example.com"):
        r = self.client.post(
            "/api/auth/register/",
            data=json.dumps({"name": name, "email": email, "password": "NetQuest!2026"}),
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 201, r.content)

    def complete(self, level_id):
        return self.client.post(
            "/api/git/complete/",
            data=json.dumps({"level_id": level_id}),
            content_type="application/json",
        )

    def test_completing_a_level_awards_xp_once(self):
        self.register()
        first = self.complete("commit-a-change")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json()["xp_awarded"], 60)
        self.assertFalse(first.json()["already_completed"])
        self.assertEqual(first.json()["profile"]["total_xp"], 60)

        second = self.complete("commit-a-change")
        self.assertEqual(second.json()["xp_awarded"], 0)
        self.assertTrue(second.json()["already_completed"])
        self.assertEqual(second.json()["profile"]["total_xp"], 60)

        learner = Learner.objects.get(user__email="ada@example.com")
        self.assertEqual(learner.total_xp, 60)
        self.assertEqual(GitLevelCompletion.objects.filter(learner=learner).count(), 1)

    def test_unknown_level_is_rejected(self):
        self.register()
        self.assertEqual(self.complete("not-a-real-level").status_code, 404)

    def test_progress_and_skill_track_completion(self):
        self.register()
        for level_id in ("commit-a-change", "branch-to-test", "merge-reviewed"):
            self.complete(level_id)
        prog = self.client.get("/api/git/progress/").json()
        self.assertEqual(len(prog["completed_level_ids"]), 3)
        self.assertEqual(prog["earned_xp"], 60 + 90 + 90)

        learner = Learner.objects.get(user__email="ada@example.com")
        skill = SkillProgress.objects.get(learner=learner, slug="version-control")
        self.assertEqual(skill.score, 50)  # 3 of 6 levels

    def test_git_xp_shows_on_dashboard(self):
        self.register()
        self.complete("rollback-revert")  # 100 xp
        dash = self.client.get("/api/dashboard/").json()
        self.assertEqual(dash["profile"]["total_xp"], 100)
        slugs = [s["slug"] for s in dash["skills"]]
        self.assertIn("version-control", slugs)
