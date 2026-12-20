# 🏋️ Gym Tracker

![CI](https://github.com/Davyrr/gym-tracker/actions/workflows/ci.yml/badge.svg)

A web app for logging workouts that tells you what to lift next time.
It looks at your recent sets for each exercise and suggests the next step, like adding weight,
adding reps or holding steady, so every session has a clear target.

**Live demo:** https://gym-tracker-0daq.onrender.com
(free hosting, so the first load after a while can take up to a minute)

> 🚧 **Work in progress.** See the [roadmap](#roadmap).

## Features

- ✅ Accounts: sign up, log in, log out (session cookies + CSRF, no tokens in the browser)
- ✅ Exercise library with 50+ built-in lifts, debounced live search and muscle-group filter
  (kept in the URL)
- ✅ Custom exercises, private to each user, with server-side validation shown inline
- ✅ Data model for workouts, sets (weight, reps, RPE) and routines
- ✅ Estimated 1-rep max per set (Epley formula)
- 🔜 Fast workout logging, built for one-handed use mid-set
- 🔜 Progressive overload suggestions
- 🔜 Strength charts, PR detection, weekly volume per muscle group

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite, React Router, TanStack Query, Tailwind CSS |
| Backend | Python 3.13, Django 5.2, Django REST Framework |
| Database | PostgreSQL (SQLite works for quick local runs) |
| Testing | Vitest + Testing Library (frontend), pytest (backend) |
| Tooling | ESLint, Prettier, Ruff, Docker, GitHub Actions |
| Hosting | Render (one Docker service) |

## Architecture

```
Browser ──► Django (one origin)
             ├─ /api/...     REST API (DRF), session auth + CSRF
             ├─ /admin/      Django admin
             └─ everything else → React app (built by Vite, served as static files)
```

In production, the Docker build compiles the React app and Django serves it. API calls
are same-origin, so there's no CORS setup and no auth tokens stored in JavaScript.
In development, the Vite dev server (hot reload) proxies `/api` to Django.

### API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/auth/me/` | Current user (or `null`); sets the CSRF cookie |
| POST | `/api/auth/signup/` | Create an account and log in |
| POST | `/api/auth/login/` | Log in |
| POST | `/api/auth/logout/` | Log out |
| GET | `/api/exercises/?q=&muscle=` | Built-in + your custom exercises |
| POST | `/api/exercises/` | Create a custom exercise |
| GET | `/api/exercises/choices/` | Muscle groups and equipment options |
| GET | `/api/exercises/:id/last-performance/` | Your sets from the last workout with this exercise |
| GET | `/api/workouts/` | Your workouts with times, duration, set count and volume |
| POST | `/api/workouts/` | Start a workout (409 if one is already in progress) |
| GET | `/api/workouts/active/` | The workout in progress, to resume it (or `null`) |
| GET, PATCH, DELETE | `/api/workouts/:id/` | A workout with its sets; edit notes; discard |
| POST | `/api/workouts/:id/finish/` | Finish a workout |
| POST | `/api/workouts/:id/sets/` | Log a set (weight, reps, optional RPE) |
| PATCH, DELETE | `/api/sets/:id/` | Fix or remove a set |

## Getting started

You need **Python 3.12+** and **Node 20+**.

### 1. Backend (terminal 1)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
export DJANGO_DEBUG=1
python manage.py migrate
python manage.py createsuperuser   # optional, for /admin
python manage.py runserver
```

### 2. Frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Edits to the React code reload instantly.

### Or with Docker

```bash
docker compose up --build
```

This starts PostgreSQL, Django and Vite. Open http://localhost:5173.

### Tests and checks

```bash
# Backend
pytest
ruff check . && ruff format --check .

# Frontend (in frontend/)
npm run typecheck
npm run lint
npm test
```

CI runs all of these on every push, with the backend tests against PostgreSQL.

## Project structure

```
config/        Django settings, URLs, SPA view
accounts/      Auth API (signup, login, logout, me)
workouts/      Models, exercise + workout API, built-in exercise library
frontend/
  src/api/         Typed API client, React Query hooks, response types
  src/components/  Layout, route guards, form helpers
  src/pages/       Home, Login, Signup, Dashboard, Exercises (+ tests)
```

## Data model

```
User ─┬─< Workout ─< WorkoutSet >─ Exercise
      ├─< Routine ─< RoutineExercise >─ Exercise
      └─< Exercise (custom; built-ins have no owner)
```

## Roadmap

- [x] **Week 1: Foundation.** Auth, models, exercise library, CI, Docker, deployment
- [x] **Week 1.5: React + TypeScript.** Moved the UI to a typed SPA on a REST API
- [ ] **Week 2: Logging.** Start a workout, add and edit sets, workout history
  - [x] API: workouts with start/finish times, sets, last performance
  - [ ] Logging screen, rest timer, history pages
- [ ] **Week 3: The smart parts.** Progressive overload engine, e1RM charts, PRs, volume stats
- [ ] **Week 4: Polish and ship.** Mobile UX, demo account, screenshots

## Deploying

The repo includes a [Render Blueprint](render.yaml): **New → Blueprint** → select this repo.
It creates the web service (one Docker image with both the API and the React app) and a
free PostgreSQL database. Every push to `main` redeploys.
