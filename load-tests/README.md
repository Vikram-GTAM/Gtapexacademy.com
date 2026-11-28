# GT Academy load tests

Tests whether the academy holds up with 100 students using it at once. Everything heavy runs on an isolated copy of
the database on this computer. The live site is only ever read from, by 5 visitors for 2 minutes at most.

## What's here

| File | What it does | Touches the live site? |
|---|---|---|
| `setup-db.mjs` | Builds `gtapex_loadtest` on local PostgreSQL: Supabase stand-in, every real migration, 2,000 test students, 10 courses, quizzes and history (`db/loadtest-data.sql`). Replaces only that one database. | No |
| `race-tests.mjs` | Fires the same request 30-50 times at the same moment: quiz submit, lesson complete, enroll, payment confirm, certificate. | No |
| `run-load.mjs` | The staged load test: 5, 25, 50, 100 (10 min), 100 (15 min), a spike to 100, recovery, and a capacity ceiling. | No |
| `db/scenarios/*.sql` | One script per student action. Each makes the same database calls the website makes, one request per transaction with the student's own id, as Supabase's API server does. | No |
| `http/prod-readonly.mjs` | 5 signed-out visitors browse the live site and API for 2 minutes, then checks that private tables and admin functions refuse a signed-out visitor. Refuses to run larger. | Read-only |
| `browser/live-pages.mjs` | Opens the live pages in Chrome on desktop and on a throttled 4G phone: load times, errors, failed requests, memory. | Read-only |
| `reports/` | Results (JSON) and the audit report. `reports/raw/` holds every per-request log and is not committed. | |

## Running

Needs Node 20+ and local PostgreSQL 18 (`pgbench`, `psql`). The database address is read from
`tests/supabase-local/.env` (`TEST_DATABASE_URL`, local only; the scripts refuse any other host).

```powershell
cd load-tests
node setup-db.mjs           # about 10 s
node race-tests.mjs         # about 10 s
node run-load.mjs --quick   # every stage for 15 s, to check things work
node run-load.mjs           # the full plan, about 41 minutes
node http/prod-readonly.mjs # live site, read-only, 2 minutes
node browser/live-pages.mjs # live site in a real browser
```

## How a virtual user is modelled

One student session opening a page every 2-8 seconds (5 on average), spread across these actions:

| Action | Share | Calls |
|---|---|---|
| Home page, course page (signed out) | 8% | `list_courses`, `course_categories`, `get_course` |
| Opening the app after sign-in | 15% | `get_me`, `student_dashboard` |
| Dashboard, My courses, notification bell | 20% | `student_dashboard`, `my_courses`, `list_notifications` |
| Course player, course page, live classes | 25% | `course_lessons`, `student_course_content`, `get_course`, `list_live_classes` |
| Quizzes: list, untimed quiz, timed quiz | 15% | `my_quizzes`, `get_quiz`, `submit_quiz`, `start_quiz` |
| Marking lessons complete and undoing | 10% | `complete_lesson`, `uncomplete_lesson` |
| Abandoned checkout | 5% | `payment_prepare`, `payment_record_order` (as the payments function), `mark_payment_failed` |
| Admin pages | 2% | `admin_dashboard`, `admin_students`, `admin_payments` |

Supabase's API server shares a small pool of database connections between all users instead of giving each user one,
so requests run over a pool of 15 connections, and waiting for a free connection counts towards response time.

## What this cannot test

* **Sign-in and sign-up (Supabase Auth)** and **Razorpay**: they're hosted services with no local copy. Supabase Auth
  also limits sign-ins per IP address, so a test from one computer can't simulate 100 students signing in.
* **The real Supabase server's size.** This computer is much faster than Supabase's smallest plans, so local numbers
  are a best case. Proving the live setup needs the same tests against a second, separate Supabase project.
* **Supabase's API server (PostgREST) itself**: downloading it was blocked on this computer. The database work it
  runs is tested; its own overhead is about 2 ms per request according to the live site's response headers.
