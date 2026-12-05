# Deploy NetQuest for a free, durable beta (lasts well beyond 30 days)

This stands up a public URL on **Render's free tier** with a **free Neon
Postgres** so your beta users' accounts and progress persist indefinitely (unlike
Render's own free database, which self-deletes after ~30 days).

The app runs as **one Docker service** that serves the React SPA and the Django
API same-origin; Python submissions are graded in an **isolated subprocess** (no
Docker daemon needed on the host).

> **Security note.** On this PaaS path, grading uses a subprocess sandbox
> (restricted Python builtins + CPU/memory limits) — a **weaker boundary than
> Docker-isolated grading**. It's appropriate for **beta testers you personally
> invite**, not an anonymous public launch. See `backend/learning/sandbox.py`.

Total time: ~15 minutes, all free, no credit card.

---

## Step 1 — Create a free, durable database (Neon)

1. Sign up at **https://neon.tech** (free, no card).
2. Create a project (any name, nearest region).
3. Copy the **connection string**. Use the **pooled** one if offered — it looks
   like:
   `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require`
4. Keep it handy for Step 3. (Neon's free tier has no expiry and no card.)

## Step 2 — Put the code on GitHub

Render deploys from a Git repo. From the repo root:

```bash
git checkout -b main
git remote add origin https://github.com/<you>/netquest.git
git push -u origin main
```

(Or with the GitHub CLI: `gh repo create netquest --private --source=. --push`.)

## Step 3 — Deploy on Render (Blueprint)

1. Sign in at **https://render.com** (sign up with GitHub).
2. **New +** → **Blueprint** → connect your repo, pick the `main` branch.
3. Render reads `render.yaml` and shows the `netquest` web service. It will ask
   for the `sync: false` values — set:
   - **`DATABASE_URL`** = your Neon connection string from Step 1.
   - `ANTHROPIC_API_KEY` = leave blank (mentor stays off) unless you want it.
4. Click **Apply**. First build takes a few minutes (builds the frontend, then
   the Python image, runs migrations, seeds the 16 missions, starts gunicorn).

You get a URL like `https://netquest.onrender.com`. Register, open the day-1
mission, **Run & submit** — grading runs in the subprocess evaluator; XP,
streaks, the leaderboard and the Git track all persist to Neon.

> If you forget `DATABASE_URL`, the app **refuses to boot** (with a clear log
> message) rather than silently running on throwaway SQLite — set it and redeploy.

## Step 4 — Keep it awake (recommended)

Render's free service **sleeps after 15 minutes idle** (first visit then takes
~30s). Create a free monitor at **https://uptimerobot.com** pinging
`https://<your-app>.onrender.com/api/health/` every ~10 minutes. This keeps it
warm during your beta and doubles as uptime monitoring.

## Step 5 — (Optional) Turn on the AI mentor

Render dashboard → your service → **Environment**:

- `ANTHROPIC_API_KEY` = `sk-ant-...`
- `NETQUEST_MENTOR_MODEL` = `claude-haiku-5-5` (cheap; the blueprint default)

Save; Render redeploys and the Mentor panel appears in the mission workspace.
Leave the key unset to keep the mentor off and free.

---

## Environment variables (reference)

| Variable | How it's set | Purpose |
|---|---|---|
| `DATABASE_URL` | you (Neon string) | Durable Postgres — **required** in production |
| `DJANGO_SECRET_KEY` | blueprint (generated) | Django secret |
| `DJANGO_DEBUG` | `0` | Production mode (secure cookies, no debug pages) |
| `NETQUEST_EVALUATOR_MODE` | `subprocess` | Grade without a Docker daemon |
| `WEB_CONCURRENCY` | `1` | gunicorn workers (safe for 512 MB free) |
| `ANTHROPIC_API_KEY` | you (optional) | Enables the AI mentor |
| `NETQUEST_MENTOR_MODEL` | `claude-haiku-5-5` | Mentor model |
| `NETQUEST_ALLOW_SQLITE` | unset | Only set `=1` for a deliberate throwaway local run |

`RENDER_EXTERNAL_HOSTNAME` and `PORT` are set by Render automatically; Django
trusts the hostname for `ALLOWED_HOSTS` and CSRF, and reads the TLS scheme from
the proxy header.

## Verify / troubleshoot

- **Won't boot, logs say "Refusing to run … on SQLite"** → `DATABASE_URL` isn't
  set; add your Neon string and redeploy.
- **Blank page** → check the build logs built the frontend and collected static;
  hard-refresh (assets are content-hashed).
- **403 on submit** → you must be on `https` (Render provides it) and logged in.
- **Health check**: `GET /api/health/` returns `{"status":"ok"}`.

## Want the stronger, Docker-isolated version instead?

That needs a host with a Docker daemon — a small free VM (Oracle Cloud Always
Free, or an AWS/GCP free-tier VM). There the full stack runs via
`docker-compose` (nginx + Django + Celery worker + Redis + the container
evaluator), keeping real container isolation and the async grading pipeline.
