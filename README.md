# 🏋️ Gym Tracker

![CI](https://github.com/Davyrr/gym-tracker/actions/workflows/ci.yml/badge.svg)

A web app for logging workouts that tells you what to lift next time.
It looks at your recent sets for each exercise and suggests the next step, like adding weight,
adding reps or holding steady, so every session has a clear target.

> 🚧 **Work in progress**: built over 4 weeks. See the [roadmap](#roadmap).

## Features

- ✅ Accounts: sign up, log in, log out
- ✅ Exercise library with 50+ built-in lifts, live search and muscle-group filter
- ✅ Custom exercises, private to each user
- ✅ Data model for workouts, sets (weight, reps, RPE) and routines
- ✅ Estimated 1-rep max per set (Epley formula)
- 🔜 Fast workout logging, built for one-handed use mid-set
- 🔜 Progressive overload suggestions
- 🔜 Strength charts, PR detection, weekly volume per muscle group

## Tech stack

| Layer | Choice |
|---|---|
| Backend | Python 3.13, Django 5.2 |
| Frontend | Django templates, HTMX, Tailwind CSS |
| Database | PostgreSQL (SQLite works for quick local runs) |
| Testing | pytest, pytest-django |
| Tooling | Ruff, Docker, GitHub Actions |
| Hosting | Render (Docker) |

## Getting started

### Option A: Docker (recommended, uses PostgreSQL)

```bash
docker compose up --build
```

Open http://localhost:8000.

### Option B: Plain Python (uses SQLite)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
export DJANGO_DEBUG=1
python manage.py migrate
python manage.py createsuperuser   # optional, for /admin
python manage.py runserver
```

### Running tests and lint

```bash
pytest
ruff check . && ruff format --check .
```

CI runs the same checks against PostgreSQL on every push.

## Project structure

```
config/      Django settings, URLs, WSGI
accounts/    Sign-up (login/logout use Django's built-in views)
workouts/    Exercises, workouts, sets, routines
  exercise_library.py   Built-in exercises, seeded by a data migration
templates/   HTML templates (HTMX partials live in templates/workouts/partials/)
```

## Data model

```
User ─┬─< Workout ─< WorkoutSet >─ Exercise
      ├─< Routine ─< RoutineExercise >─ Exercise
      └─< Exercise (custom; built-ins have no owner)
```

## Roadmap

- [x] **Week 1: Foundation.** Project setup, auth, models, exercise library, CI, Docker
- [ ] **Week 2: Logging.** Start a workout, add and edit sets, workout history
- [ ] **Week 3: The smart parts.** Progressive overload engine, e1RM charts, PRs, volume stats
- [ ] **Week 4: Polish and ship.** Mobile UX, live deployment, demo account, screenshots

## Deploying

The repo includes a [Render Blueprint](render.yaml). In Render, choose
**New → Blueprint**, select this repo, and it creates the web service plus a free
PostgreSQL database.
