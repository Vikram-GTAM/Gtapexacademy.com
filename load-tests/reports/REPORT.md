# GT Academy: 100-concurrent-student load and performance audit

Run on 17 November 2026. Raw results are in this folder (`*.json`, `charts/`, and `raw/` for per-request logs).

## 1. Verdict: CONDITIONAL PASS

The academy's own backend handled 100 simultaneous students for 25 minutes with **0 failed requests out of 30,109
page views, a p95 response time of 24-27 ms, and every quiz answer, progress update and payment record saved**.
At its limit it served about 1,000 page views per second, roughly **50 times** what 100 busy students need.

It isn't a full PASS for three reasons:

1. **Sign-in, sign-up and Razorpay weren't load-tested.** They run on Supabase's and Razorpay's servers, have no
   local copy, and limit requests per IP address, so one computer can't simulate 100 students signing in.
2. **The tests ran on this computer's database, which is much faster than Supabase's smallest plans.** The numbers
   are a best case for the code, not proof for the live server.
3. **One real bug:** if a student submits the same quiz attempt twice at the same moment, for example from two tabs,
   it's graded more than once and duplicate answers are saved (section 7).

## 2. How a request travels

```
Browser (React 18 + Vite, hosted on Vercel or Hostinger)
   │  supabase-js 2.50, HTTPS
   ▼
Supabase (project liykdynxnjmyrxsulswu, behind Cloudflare, Mumbai edge)
   ├─ Auth (sign-in, sign-up, sessions)            ← hosted service: not load-tested
   ├─ PostgREST API  →  /rest/v1/rpc/<function>     ← about 2 ms of its own (x-envoy-upstream-service-time)
   │     └─ PostgreSQL: 80 SECURITY DEFINER functions, 22 tables, row-level security with no direct table access
   ├─ Storage (thumbnails, uploads)
   └─ Edge Functions: payments, razorpay-webhook, enquiry-alert   ← not deployed yet
Video: YouTube embeds (YouTube's network, not the academy's)
```

All business logic lives in the database functions, so loading those functions under concurrency is the core test.

## 3. Environment and safety

| Item | Finding |
|---|---|
| Live database | Supabase project `liykdynxnjmyrxsulswu` is **production**: real students sign up there. |
| What was heavy-tested | `gtapex_loadtest`, a separate database on this computer, built from the same 12 migrations plus 2,000 test students, 10 courses, 256 lessons, 32,000 progress rows, 40,000 quiz answers, 30,000 notifications and 3,900 payments. |
| What touched production | Read-only: 5 signed-out visitors for 2 minutes (twice), access-denial checks, and one real-browser pass over 9 public pages. No sign-ins, writes, emails or payments. |
| Secrets | None printed, copied or committed. The scripts read the database address from the git-ignored `.env` and refuse any non-local host. |
| Machine | 16 cores, 15.6 GB RAM, Windows 11, PostgreSQL 18.6 (max 100 connections). Database, load generator and monitors all on one computer. |

## 4. Method

* **Tool:** `pgbench` (PostgreSQL's load generator), already installed. Downloading k6 and PostgREST was blocked by
  this computer's safety settings, and Playwright isn't installed. Browser checks used the installed Chrome directly.
* **Each request is reproduced exactly:** its own transaction, the `authenticated` role, the student's id in the JWT
  claims, and the same RPC call and arguments the website sends. So row-level security, permission checks and grading
  all run for real.
* **Connection pool of 15**, like Supabase's API server, which shares a small pool instead of giving each user a
  connection. Waiting for a free connection counts towards response time.
* **Virtual user** = one student opening a page every 2-8 s (5 s on average). That's much busier than a real student
  watching a 10-minute lesson, so 100 virtual users is a harsh version of 100 real ones.
* **Mix:** 8% public pages, 15% opening the app, 20% dashboard, My courses and notification bell, 25% course player
  and course pages, 15% quizzes (half timed), 10% lesson complete or undo, 5% abandoned checkout, 2% admin pages.
* **Write check after every stage:** quiz attempts, answer rows and payment rows in the database were counted
  against what the test sent.

## 5. Results by stage

| Stage | Users | Duration | Page views | Failed | avg | p50 | p90 | p95 | p99 | max | Writes saved |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Smoke | 5 | 2 min | 116 | 0 | 52 | 29 | 148 | 175 | 258 | 285 | Yes |
| 2 Initial | 25 | 3 min | 886 | 0 | 28 | 17 | 34 | 74 | 286 | 829 | Yes |
| 3 Medium | 50 | 5 min | 2,978 | 0 | 18 | 14 | 24 | 31 | 118 | 305 | Yes |
| **4 Target** | **100** | **10 min** | **12,108** | **0** | **15** | **13** | **21** | **24** | **83** | **277** | **Yes** |
| **5 Sustained** | **100** | **15 min** | **18,001** | **0** | **17** | **14** | **23** | **27** | **109** | **1,128** | **Yes** |
| 6 Spike 0→100 in 30 s | 33/66/100 | 30 s | 396 | 0 | 30-35 | 23-28 | 50-62 | 62-69 | 95-220 | 253 | Yes |
| 6 Spike hold | 100 | 1 min | 1,197 | 0 | 16 | 14 | 25 | 39 | 67 | 253 | Yes |
| 7 Recovery | 10 | 2 min | 224 | 0 | 23 | 16 | 32 | 65 | 168 | 249 | Yes |
| 8 Ceiling, pool 15 | no pause | 1 min | 64,973 | 0 | 14 | 8 | 15 | 19 | 287 | 563 | Yes |
| 9 Ceiling, pool 60 | no pause | 1 min | 57,971 | 0 | 61 | 27 | 70 | 97 | 1,487 | 3,134 | Yes |

All times are milliseconds per page view, which is 1-3 database calls. The slower low-load stages are an artefact of
idle connections and Windows timers at very low request rates: the 5-user stage is slower than the 100-user one.

**Throughput at 100 users:** 20 page views and 34 API calls per second. **Ceiling:** about 1,083 page views and
1,786 calls per second. Raising the pool from 15 to 60 connections made things *slower* (stage 9), so a bigger pool
won't help. Supabase's default is right.

**Writes in the 15-minute run:** 1,818 quiz attempts sent, 1,818 saved and submitted, with 18,180 answer rows as
expected. 893 checkout orders sent and 893 saved. 0 deadlocks, 0 lock waits seen, 0 failed writes.

Charts: `charts/latency-by-stage.svg`, `charts/sustained-over-time.svg`, `charts/sustained-db-memory.svg`.

### Response time by action (100 users, 15 minutes)

| Action | Count | avg | p95 | p99 | max |
|---|---|---|---|---|---|
| Opening the app (`get_me` + `student_dashboard`) | 2,669 | 16 | 25 | 35 | 157 |
| Course player (`course_lessons` + `student_course_content`) | 2,731 | 16 | 26 | 38 | 187 |
| Dashboard | 1,801 | 14 | 22 | 29 | 98 |
| Lesson complete / undo | 1,217 / 564 | 12 | 20 | 23 | 77 |
| Quiz: untimed / timed (open, start, submit, grade) | 916 / 902 | 19 | 30 | 46 | 269 |
| Abandoned checkout (3 calls) | 893 | 17 | 29 | 47 | 86 |
| Notification bell, live classes, My courses, quizzes list | 900 each | 11-13 | 18-21 | 20-30 | 37-81 |
| Public home / course page | 891 / 533 | 17 / 12 | 27 / 19 | 38 / 22 | 49 / 27 |
| **Admin: dashboard + students + payments** | 346 | **146** | **317** | **802** | **1,128** |

Every student and public action stayed under 50 ms at p99. The only slow item is the admin overview (section 7, item 3).

## 6. Resources

| | 100 users, 15 min | Ceiling (pool 15) |
|---|---|---|
| Database CPU | 1% average, 12% peak of the machine | 42% average, 52% peak |
| Database memory | 88 → 147 MB, peak 170 MB | 148 → 150 MB |
| Memory after load, recovery stage | Back to 21 MB | |
| Load generator CPU | 0% | 6% |
| Cache hit rate | 100%: all data fits in memory | 100% |

**No memory leak:** database memory rose while connections warmed up, levelled off around 150 MB, and dropped back
when load fell. **This computer was never the bottleneck at 100 users.** Note: Windows' `Processor(_Total)` counter
reads 100% here even when idle, so CPU was measured with the `Processor Information` counter instead.

## 7. Problems found, by priority

| # | Severity | Problem | Evidence | Cause | Smallest fix | File |
|---|---|---|---|---|---|---|
| 1 | **High** | The same quiz attempt submitted twice at the same moment is graded more than once | 30 simultaneous submits of one attempt: 10 succeeded and 100 answer rows were saved instead of 10. The website blocks double clicks in one tab, but not two tabs or a network retry. | `submit_quiz` checks `submitted_at is null`, then writes, without locking the attempt row | Add `for update` to the `select ... from quiz_attempts where id = p_attempt_id` line. One word, and the second submit gets the existing "already submitted" message. | `20261030000003_student_api.sql`, via a new migration |
| 2 | Low | Double-clicking Enroll on a free course can show a technical error | 30 simultaneous enrolls: still exactly 1 enrollment and 1 notification, but 5 got "duplicate key value violates unique constraint". The data is correct. | Check-then-insert in `enroll_user` | `insert ... on conflict do nothing`, and notify only if a row was inserted | `20261030000002_security.sql` (`private.enroll_user`) |
| 3 | Low | Same for certificates | 30 simultaneous requests: 1 certificate (correct), 1 technical error | Check-then-insert in `generate_certificate` | Same `on conflict` pattern | `20261030000003_student_api.sql` |
| 4 | Medium | Admin overview is slowest | p99 802 ms, max 1.1 s under load. `admin_dashboard` alone takes 33-42 ms against 2,000 students; the student pages take 3-4 ms. | Counts and sums over whole tables on every visit | Fine for one or two admins. If it grows: cache the counts for a minute or add summary indexes. No action needed now. | `20261030000004_admin_api.sql` |
| 5 | Medium | Live API responses take about 250 ms each from India, against about 2 ms of database time | Live read-only run: `list_courses` p50 242 ms, p95 546 ms. Supabase reports 2 ms upstream. | Distance and network: Cloudflare edge in Mumbai, Supabase's own time is tiny | Check the project's region in Supabase settings. If it's not Mumbai (`ap-south-1`), a Mumbai project would cut this most. Pages already fetch in parallel. | Supabase settings |
| 6 | Low | A mistyped course address shows "invalid input syntax for type uuid" instead of "Course not found" | Found by the browser test (my test used a made-up address; real links work) | `get_course` receives text that isn't an ID | Show "Course not found" for that error on the course page | `pages/public/CourseDetail.tsx` |
| 7 | Low | The admin dashboard download is 379 KB (104 KB compressed) | Build output | The chart library | Students never download it (it loads only on the admin page). No action needed. | |

**Duplicate payment webhooks are handled correctly:** 30 simultaneous confirmations of one payment produced exactly
1 enrollment, 1 student notification and 1 admin notification, because `payment_mark_paid` locks the payment row.
Lesson completion (50 at once) saved exactly 1 row, and 40 students submitting the same quiz together were each graded
separately.

## 8. Security and reliability checks

| Check | Result |
|---|---|
| Signed-out visitor calling admin, student and payment functions on **live** | All 6 refused (401) |
| Signed-out visitor reading `profiles`, `payments`, `quiz_options` (answer key), `enrollments`, `notifications`, `contact_messages` on **live** | All 6 refused (401) |
| A student calling all 46 admin functions (local test suite) | All refused |
| Students reading each other's data, harmful links, form spam limits, verification-only profiles | Full local suite passed |
| Secrets in the code | None. The site only holds the public Supabase key. |
| Form spam | Limited to 10 per hour per visitor per form |
| Sign-in brute force | Left to Supabase Auth's built-in limits (not tested) |

## 9. Live site in a real browser (read-only)

Chrome on desktop and on a phone with throttled 4G (150 ms round trip, about 9 Mbps, 4× slower CPU), empty cache every time:

| Page | Desktop, first paint / largest paint | Phone 4G, first paint / largest paint | Download |
|---|---|---|---|
| Home | 1.4 s / 1.5 s | 0.9 s / 1.5 s | 228-480 KB |
| Courses | 0.6 s / 1.3 s | 0.7 s / 2.0 s | 382-572 KB |
| About, Placements, Contact, Login, Register | 0.3-0.8 s | 0.7 s | 185-220 KB |

No JavaScript errors and no failed requests on any real page. Browser memory stayed at 3-20 MB. Google counts
under 2.5 s for the largest paint as good, and every page met that.

## 10. Not tested, and why

| Area | Why not | How to test it safely |
|---|---|---|
| Sign-in and sign-up under load | Hosted Supabase Auth with per-IP limits; no local copy | A second Supabase project (free) with 100 pre-made test accounts, using k6 from a cloud runner |
| Razorpay checkout and webhooks | Edge Functions aren't deployed, and there are no test keys | Deploy to a test project with Razorpay **test** keys. The database side is covered above. |
| The real Supabase server size | Testing production would mean writing to it | Same second project, same scripts pointed at it |
| PostgREST's own overhead | Download blocked | Live headers show about 2 ms |
| File uploads and assignments | Storage isn't in the local copy | Test project |
| Video | YouTube serves it, not the academy | Not needed |

## 11. Action plan

1. **Now:** fix item 1, the quiz double-submit. It's a one-word database change plus a migration and a test.
2. **Soon:** fix items 2, 3 and 6, the friendlier messages. They're small, and no data is at risk.
3. **Before advertising to 100+ students:** check the Supabase project's region (item 5), deploy the payment
   functions with Razorpay test keys, and run these scripts against a separate test Supabase project to confirm the
   real plan's capacity and sign-in under load.
4. **Watch:** the admin dashboard speed (item 4) once there are thousands of students.

**None of these fixes have been made.** They are proposals for your approval.
