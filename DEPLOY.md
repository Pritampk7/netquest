# Deploying NetQuest for free (Render)

This gets a public, shareable URL on Render's free tier for testing with invited
users. The app runs as **one Docker service** that serves the React SPA and the
Django API same-origin; Python submissions are graded in an **isolated
subprocess** (no Docker daemon required on the host).

> **Security note — read this.** On the free (PaaS) path, grading uses a
> subprocess sandbox (restricted Python builtins + CPU/memory limits), which is a
> **weaker boundary than the Docker/container grading** used in local dev. It is
> appropriate for **testers you personally invite**, not an anonymous public
> launch. A determined sandbox escape could reach the web process's environment
> (DB credentials, any API key) and network. Keep secrets minimal, keep the
> mentor key off unless you need it, and move to the VM path (Docker-isolated
> grading) before opening it to the public. See `sandbox.py` for details.

## What you need (all free)

- A **GitHub** account (Render deploys from a Git repo).
- A **Render** account — https://render.com (sign up with GitHub).
- *Optional:* a **Neon** Postgres database (https://neon.tech) for a database
  that doesn't expire — Render's free Postgres is deleted ~30 days after
  creation. The blueprint works without this; add it when you want the test to
  outlast a month.
- *Optional:* an **Anthropic API key** to turn on the AI mentor.

## 1. Push the code to GitHub

From the repo root (you're on branch `backend-platform`):

```bash
git checkout -b main            # Render deploys a branch; main is simplest
git remote add origin https://github.com/<you>/netquest.git
git push -u origin main
```

(Or use the GitHub CLI: `gh repo create netquest --private --source=. --push`.)

## 2. Deploy on Render (one click, via the blueprint)

The repo includes `render.yaml`, so Render provisions everything for you:

1. In Render: **New +** → **Blueprint**.
2. Connect your GitHub repo and pick the branch you pushed (`main`).
3. Render reads `render.yaml` and shows a free **web service** (`netquest`) plus a
   free **Postgres** (`netquest-db`). Click **Apply**.
4. First build takes a few minutes (it builds the frontend, then the Python
   image, runs migrations, seeds the 16 missions, and starts gunicorn).

When it's live you get a URL like `https://netquest.onrender.com`. Open it,
register an account, open the day-1 mission, and **Run & submit** — grading runs
in the subprocess evaluator.

> The free web service **sleeps after 15 minutes idle**; the next visit takes
> ~30s to wake. That's normal on the free tier.

## 3. (Optional) Turn on the AI mentor

In the Render dashboard → your `netquest` service → **Environment**, set:

- `ANTHROPIC_API_KEY` = your key (`sk-ant-...`)
- `NETQUEST_MENTOR_MODEL` = `claude-haiku-5-5` (cheap) — already the blueprint
  default; use `claude-sonnet-5-5` or `claude-opus-5-5` for richer coaching.

Save; Render redeploys. The Mentor panel then appears in the mission workspace.
Leave the key unset to keep the mentor off (and free).

## 4. (Optional) Use a database that doesn't expire

Create a free Postgres on Neon, copy its connection string, then on the Render
service set `DATABASE_URL` to that string (this overrides the bundled Render DB).
Redeploy. Your learners' accounts and progress then persist indefinitely.

## Environment variables (reference)

| Variable | Set by blueprint | Purpose |
|---|---|---|
| `DATABASE_URL` | yes (Render DB) | Postgres connection; override with Neon for durability |
| `DJANGO_SECRET_KEY` | yes (generated) | Django secret |
| `DJANGO_DEBUG` | `0` | Production mode (secure cookies, no debug pages) |
| `NETQUEST_EVALUATOR_MODE` | `subprocess` | Grade without a Docker daemon |
| `WEB_CONCURRENCY` | `2` | gunicorn workers |
| `ANTHROPIC_API_KEY` | you (optional) | Enables the AI mentor |
| `NETQUEST_MENTOR_MODEL` | `claude-haiku-5-5` | Mentor model |

`RENDER_EXTERNAL_HOSTNAME` and `PORT` are set by Render automatically; Django
trusts the hostname for `ALLOWED_HOSTS` and CSRF.

## Verify / troubleshoot

- **Blank page** → check the service logs built the frontend and collected static
  files; hard-refresh (assets are content-hashed).
- **403 on submit** → make sure you're on `https` (secure cookies need it; Render
  provides it) and that you registered/logged in first.
- **Evaluator error** → confirm `NETQUEST_EVALUATOR_MODE=subprocess` is set.
- **Health check**: `GET /api/health/` should return `{"status":"ok"}`.

## Want the stronger, Docker-isolated version instead?

That needs a host with a Docker daemon — a small free VM (Oracle Cloud Always
Free, or an AWS/GCP free-tier VM). There the full stack runs via
`docker-compose` (nginx + Django + Celery worker + Redis + the container
evaluator), keeping real container isolation and the async grading pipeline. Ask
and this repo can add that path.
