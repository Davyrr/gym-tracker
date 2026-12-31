# Gym Tracker

![CI](https://github.com/Davyrr/gym-tracker/actions/workflows/ci.yml/badge.svg)

A web app for tracking your gym workouts: exercises, sets and training history.

**Live demo:** https://gym-tracker-0daq.onrender.com
(free hosting, so the first load after a while can take up to a minute)

## Features

- Accounts: sign up, log in, log out (session cookies + CSRF, no tokens in the browser)
- Exercise library with 50+ built-in lifts, debounced live search and muscle-group filter
  (kept in the URL)
- Custom exercises, private to each user, with server-side validation shown inline
- Workout logging, built for one hand at the gym: start or resume a workout, pick exercises,
  log sets with +/− steppers or "Same again", and see what you lifted last time
- Tap any set to fix a typo or delete it, even after the workout is finished
- Rest timer that starts after each set, survives a reload or a locked phone, and buzzes
  when the rest is over
- Finish a workout with notes and get a summary (duration, sets, new records), or discard it
- History of past workouts with their exercises, duration and set count
- Sets appear instantly (optimistic updates) and roll back if saving fails
- Workout API: start, resume and finish workouts; log, edit and delete sets (weight, reps, RPE);
  look up your sets from the last time you did an exercise
- Estimated 1-rep max per set (Epley formula)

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
| GET | `/api/exercises/:id/` | One exercise |
| GET | `/api/exercises/:id/last-performance/` | Your sets from the last workout with this exercise |
| GET, PUT, DELETE | `/api/exercises/:id/settings/` | Your rep range and weight jump for an exercise; DELETE resets to defaults |
| GET | `/api/exercises/:id/suggestion/` | Suggested weight and reps for next time, with the reason (or `null`) |
| GET | `/api/exercises/:id/records/` | Your all-time bests: weight, estimated 1RM, bodyweight reps |
| GET | `/api/exercises/:id/progress/` | Your best estimated 1RM from each finished workout, oldest first |
| GET | `/api/workouts/` | Your workouts with times, duration, set count and volume |
| POST | `/api/workouts/` | Start a workout (409 if one is already in progress) |
| GET | `/api/workouts/active/` | The workout in progress, to resume it (or `null`) |
| GET, PATCH, DELETE | `/api/workouts/:id/` | A workout with its sets; edit notes; discard |
| POST | `/api/workouts/:id/finish/` | Finish a workout |
| GET | `/api/workouts/:id/records/` | The records broken in that workout, and what they beat |
| PUT, DELETE | `/api/workouts/:id/exercises/:exercise_id/` | Add an exercise with a planned number of sets, change the number, or take it out |
| POST | `/api/workouts/:id/sets/` | Log a set (weight, reps, optional RPE) |
| GET | `/api/muscles/week/` | Sets per muscle group since Monday |
| GET | `/api/volume/weekly/?weeks=` | Training volume (weight × reps) and sets per week, for the last 12 weeks by default |
| PATCH, DELETE | `/api/sets/:id/` | Fix or remove a set |

## Getting started

You need **Python 3.12+** and **Node 22.22+**.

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
  src/components/  Layout, route guards, set logging, rest timer, form helpers
  src/hooks/       Rest timer, debounced value
  src/lib/         Formatting, set validation, grouping sets by exercise
  src/pages/       One file per screen (+ tests)
```

## Data model

```
User ─┬─< Workout ─┬─< WorkoutSet >─ Exercise
      │            └─< WorkoutExercise >─ Exercise
      ├─< Routine ─< RoutineExercise >─ Exercise
      ├─< ExerciseSettings >─ Exercise
      └─< Exercise (custom; built-ins have no owner)
```

## Deploying

The repo includes a [Render Blueprint](render.yaml): **New → Blueprint** → select this repo.
It creates the web service (one Docker image with both the API and the React app) and a
free PostgreSQL database. Every push to `main` redeploys.
