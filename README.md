# NetQuest MVP – Phase 2

A gamified learning platform for network engineering and network automation.

- **Frontend:** React 19 + Vite
- **Backend:** Django 5.2
- **Database:** SQLite locally; PostgreSQL can be enabled by environment variables
- **Authentication:** Django session authentication with CSRF protection
- **Learning:** Beginner / Intermediate / Advanced tracks, daily missions, learner-specific progress, XP and leaderboard
- **Python evaluation:** Hidden function tests executed in a short-lived Docker container
- **Ansible evaluation:** Safe YAML parsing and structural playbook checks (no router execution yet)

Phase 2 turns the curriculum from previews into assessable missions. All 16 seeded missions have an evaluator: 14 Python function missions and two Ansible playbook structure missions. The private Python test inputs and expected outputs stay on the backend and are not returned by mission detail APIs.

## Requirements

- Python 3.10+
- Node.js 18+ and npm
- Docker Desktop on macOS, or Docker Engine on Linux, for Python mission evaluation

## 1. Start Docker and build the Python evaluator image

Start Docker Desktop, then from the project root (`netquest-mvp/`) run:

```bash
docker build -t netquest-python-evaluator:local ./evaluator
```

The evaluator container is launched per submission. It has no network, a read-only root filesystem, a non-root user, dropped Linux capabilities, CPU/memory/PID limits and a short timeout. The Django app does not execute learner Python in its own process.

Optional environment variables:

```bash
export NETQUEST_EVALUATOR_IMAGE=netquest-python-evaluator:local
export NETQUEST_EVALUATOR_TIMEOUT=8
```

## 2. Start the Django backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8000
```

`seed_demo` creates or updates the three learning tracks and their evaluator configuration. It does not create a shared demo learner. Run it again after updating curriculum content.

Backend health check: http://127.0.0.1:8000/api/health/

## 3. Start the React frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. New users can register with their name, email address and a password of at least 8 characters. Returning users can log in.

Vite proxies `/api` requests to Django at `http://127.0.0.1:8000`. Keep the frontend and API on the same browser origin through this proxy during local development.

## 4. Try the learning flow

1. Register a learner account and open the Beginner path.
2. Open **Find the interfaces that are up**.
3. Replace the TODOs with a function named `get_up_interfaces(interfaces)`.
4. Click **Run checks**. Your function is evaluated against multiple visible-rubric/hidden-input test cases in the Docker evaluator.
5. A partial score is shown for incomplete work. Your best score is retained; XP and mission completion are awarded once when all required tests pass.
6. Continue through the Beginner Python missions. The Intermediate track includes Ansible YAML challenges.

Example solution for the first mission:

```python
def get_up_interfaces(interfaces):
    up_interfaces = []
    for interface in interfaces:
        if interface["status"] == "up":
            up_interfaces.append(interface["name"])
    return up_interfaces
```

### Ansible mission behavior

The Ansible missions validate YAML syntax and inspect playbook structure (hosts, connection type, task names, network modules, registered results and idempotent configuration patterns). **They do not execute playbooks or connect to routers.** Live Ansible execution against virtual network nodes belongs to Phase 3, when isolated network labs are added.

## API endpoints

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/health/` | Public | API health |
| GET | `/api/auth/csrf/` | Public | Set/read CSRF cookie |
| GET | `/api/auth/me/` | Public | Check current session |
| POST | `/api/auth/register/` | CSRF required | Create account and learner profile |
| POST | `/api/auth/login/` | CSRF required | Start learner session |
| POST | `/api/auth/logout/` | CSRF required | End learner session |
| GET | `/api/dashboard/` | Required | Learner stats, tracks, mission state and leaderboard |
| GET | `/api/missions/<slug>/` | Required | Open an unlocked mission; only public rubric data is returned |
| POST | `/api/missions/<slug>/submit/` | Required + CSRF | Enqueue a solution for grading; returns a job (inline result in eager mode) |
| GET | `/api/submissions/<id>/` | Required (owner) | Poll a submission's grading state; carries the full result once done |
| POST | `/api/missions/<slug>/mentor/` | Required + CSRF | Stream AI-mentor coaching (SSE); 503 when the mentor is disabled |

## Scaling: the async grading pipeline

Grading no longer runs inside the HTTP request. A submission is written to a
`Submission` log, enqueued onto a **Celery + Redis** queue, and graded by a
**worker pool** whose `--concurrency` caps how many Docker evaluator containers
run at once. The web process returns immediately (`202` with a job id) and the
frontend polls `/api/submissions/<id>/`. A burst of submissions queues and
drains instead of spawning one container per request — verified with a 16-way
simultaneous load test (all accepted in ~130 ms, drained in ~1.2 s).

**Graceful fallback:** with no `CELERY_BROKER_URL` set, grading runs inline
(eager) in the web process, so local development needs neither Redis nor a
worker and `submit` returns the result immediately.

Run the full async stack locally with one command:

```bash
./scripts/dev-stack.sh      # Redis (Docker) + Celery worker + Django
```

Or manually:

```bash
docker compose up -d redis
export CELERY_BROKER_URL=redis://localhost:6379/0
cd backend
venv/bin/celery -A config worker --loglevel=info --concurrency=4   # terminal 1
venv/bin/python manage.py runserver 8000                            # terminal 2
```

For real parallelism beyond a handful of workers, use Postgres
(`docker compose --profile postgres up -d`, then `DB_ENGINE=postgres`); SQLite is
configured with WAL + a busy timeout but is for development only. All settings
are documented in `backend/.env.example`.

## AI Mentor (optional)

NetQuest's signature feature: a Claude-powered mentor that coaches the learner's
automation mindset rather than just passing or failing their code. It streams
token-by-token over Server-Sent Events, in two modes — a Socratic **hint** and a
**review** that explains why checks failed and ties the fix to an automation
principle (idempotency, reusable functions, structured data, scaling to many
devices). It never sees hidden test inputs or expected outputs.

It is **off by default** and enabled by an API key — without one the endpoint
returns `503` and the deterministic evaluator feedback stands on its own:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
# optional: trade coaching quality for cost at scale
export NETQUEST_MENTOR_MODEL=claude-haiku-5-5
```

A prompt-cached per-mission context keeps repeat calls cheap, and a soft
per-learner daily cap (`NETQUEST_MENTOR_DAILY_LIMIT`) bounds spend.

## Database configuration

SQLite is used by default. To use PostgreSQL, set these variables before starting Django:

```bash
export DB_ENGINE=postgresql
export POSTGRES_DB=netquest
export POSTGRES_USER=netquest
export POSTGRES_PASSWORD='replace-with-a-secret'
export POSTGRES_HOST=127.0.0.1
export POSTGRES_PORT=5432
```

Create the database and role first, then run `python manage.py migrate` and `python manage.py seed_demo`.

## Tests and build

Backend tests:

```bash
cd backend
python manage.py test learning
```

Frontend production build:

```bash
cd frontend
npm run build
```

The backend tests cover authentication, per-learner unlocking, duplicate XP protection, best-score retention, hidden-test confidentiality, Ansible YAML validation, CSRF behavior, the async grading job + poll endpoint (submission ownership included), and the AI-mentor gate and streaming.

## Important security boundary

The Docker runner is a **development MVP isolation layer**, not a hardened public multi-tenant code-execution service. Containers share the host kernel. Restricted builtins and Docker limits reduce risk, but a determined hostile user may still attempt a container/kernel escape. Before accepting untrusted public submissions, move execution to dedicated isolated worker hosts and use a stronger boundary such as microVM-based execution (for example Firecracker/Kata) or a suitably configured sandbox runtime (for example gVisor), with per-job quotas, network egress controls, image pinning, queue limits, audit logs and monitoring. Do not mount the host filesystem or Docker socket into learner containers.

The evaluator image itself contains no credentials or network configuration. The Django process uses the Docker CLI to start and remove short-lived containers; keep this capability on a trusted backend host only.

## Current limitations / next phase

- Python exercises currently focus on pure input/output functions with a restricted builtins set; imports and arbitrary third-party packages are not available in the exercise runner.
- The Netmiko lesson evaluates construction of connection parameters, not a real SSH session.
- Ansible missions validate YAML structure only; no Ansible playbook is run yet.
- No live network lab is provisioned yet. Phase 3 will add a separate Lab Orchestrator, Containerlab and FRRouting nodes, browser terminal access, and post-run network-state evaluation.
- No email verification or password-reset flow is included.
- Before production deployment, set a strong `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, production `DJANGO_ALLOWED_HOSTS` and `DJANGO_CSRF_TRUSTED_ORIGINS`; configure HTTPS and secure cookies; add rate limits, backups, monitoring and account recovery.

## Suggested next milestone

Phase 3: provision a private two-router Containerlab + FRRouting topology for each learner, provide browser terminal access, then evaluate OSPF neighbors, routes and end-to-end reachability. Keep mission content and XP independent from the lab provider.
