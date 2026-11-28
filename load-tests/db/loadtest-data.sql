-- Test data for the isolated load-test database ONLY (gtapex_loadtest on local PostgreSQL).
-- Never run this against Supabase: it creates 2,000 fake students.
-- Every id is predictable, so the load scripts can address users, lessons and quizzes without lookups.
\set ON_ERROR_STOP 1

create schema loadtest;
create function loadtest.id(p_kind int, p_n bigint) returns uuid language sql immutable as
$$ select (p_kind::text || '0000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
-- kinds: 1 user, 2 course, 3 module, 4 lesson, 5 quiz, 6 question, 7 option. Admin is user 999999.
create function loadtest.user_id(n bigint) returns uuid language sql immutable as $$ select loadtest.id(1, n) $$;

-- Quiz answers the way the browser sends them; pick 1 = all correct, otherwise a mix.
create function loadtest.answers(p_quiz int, p_pick int) returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_object('question_id', loadtest.id(6, p_quiz * 100 + i),
                                      'option_id', loadtest.id(7, (p_quiz * 100 + i) * 10 + case when p_pick = 1 then 1 else 1 + (i + p_pick) % 4 end)))
  from generate_series(1, 10) i
$$;
grant usage on schema loadtest to authenticated, anon, service_role;
grant execute on all functions in schema loadtest to authenticated, anon, service_role;

-- ---------------------------------------------------------------- people
-- 1-100: the virtual users who act during the test. 101-2000: other students, so tables are realistically full.
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
select loadtest.user_id(n), 'student' || n || '@loadtest.local', jsonb_build_object('name', 'Load Student ' || n), now()
from generate_series(1, 2000) n;
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
values (loadtest.user_id(999999), 'admin@loadtest.local', '{"name":"Load Admin"}', now());
update public.profiles set role = 'admin' where id = loadtest.user_id(999999);

-- ---------------------------------------------------------------- catalog: 10 published courses like the live site
-- Course 1 is free (all students enrolled). Courses 2-10 are paid; course 10 is the one bought during the test.
insert into public.courses (id, title, slug, short_description, description, category, price, is_published, features)
select loadtest.id(2, k),
       case k when 1 then 'Load Test Course' else 'Load Programme ' || k end,
       'load-course-' || k, 'Short description ' || k, repeat('Course description text. ', 40),
       (array['Digital Marketing', 'SEO', 'Entrepreneurship', 'Placement Programme', 'AI & Analytics'])[1 + k % 5],
       case k when 1 then 0 else 14999 + k * 1000 end, true, '["Live classes","Certificate","Projects"]'
from generate_series(1, 10) k;

insert into public.course_modules (id, course_id, title, position)
select loadtest.id(3, k * 100 + m), loadtest.id(2, k), 'Module ' || m, m
from generate_series(1, 10) k, generate_series(1, case k when 1 then 5 else 4 end) m;

insert into public.lessons (id, module_id, title, description, video_url, duration_seconds, position, is_free_preview)
select loadtest.id(4, k * 10000 + m * 100 + l), loadtest.id(3, k * 100 + m), 'Lesson ' || m || '.' || l,
       repeat('Lesson notes. ', 20), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 600 + l * 60, l, l = 1
from generate_series(1, 10) k, generate_series(1, case k when 1 then 5 else 4 end) m, generate_series(1, case k when 1 then 8 else 6 end) l;

-- Quiz 1: no timer. Quiz 2: 15-minute timer (needs start_quiz first). 10 questions, 4 options, option 1 correct.
insert into public.quizzes (id, course_id, title, time_limit_minutes, show_results, is_published)
values (loadtest.id(5, 1), loadtest.id(2, 1), 'Practice quiz', 0, true, true),
       (loadtest.id(5, 2), loadtest.id(2, 1), 'Timed module test', 15, true, true);
insert into public.quiz_questions (id, quiz_id, text, marks, position)
select loadtest.id(6, q * 100 + i), loadtest.id(5, q), 'Question ' || i || ' of quiz ' || q, 1, i
from generate_series(1, 2) q, generate_series(1, 10) i;
insert into public.quiz_options (id, question_id, text, is_correct)
select loadtest.id(7, (q * 100 + i) * 10 + o), loadtest.id(6, q * 100 + i), 'Option ' || o, o = 1
from generate_series(1, 2) q, generate_series(1, 10) i, generate_series(1, 4) o;

insert into public.assignments (course_id, title, instructions, deadline, max_marks)
select loadtest.id(2, 1), 'Assignment ' || a, 'Instructions', now() + interval '30 days', 100 from generate_series(1, 2) a;
insert into public.live_classes (course_id, title, starts_at, ends_at, meeting_url)
select loadtest.id(2, 1), 'Live class ' || c, now() + c * interval '2 days', now() + c * interval '2 days' + interval '1 hour', 'https://meet.example.com/x' || c
from generate_series(1, 3) c;

-- ---------------------------------------------------------------- history, so queries read realistic volumes
insert into public.enrollments (user_id, course_id) select loadtest.user_id(n), loadtest.id(2, 1) from generate_series(1, 2000) n;
insert into public.enrollments (user_id, course_id) select loadtest.user_id(n), loadtest.id(2, 2) from generate_series(1, 100) n;
insert into public.enrollments (user_id, course_id)
select loadtest.user_id(n), loadtest.id(2, 2 + (n + j) % 8) from generate_series(101, 2000) n, generate_series(0, 1) j;

insert into public.lesson_progress (user_id, lesson_id, completed_at)
select loadtest.user_id(n), loadtest.id(4, 10000 + m * 100 + l), now() - random() * interval '60 days'
from generate_series(1, 2000) n, generate_series(1, 5) m, generate_series(1, 8) l where random() < 0.4;

insert into public.payments (user_id, course_id, amount, status, razorpay_order_id, razorpay_payment_id)
select e.user_id, e.course_id, 15999, 'paid', 'order_hist_' || row_number() over (), 'pay_hist_' || row_number() over ()
from public.enrollments e where e.course_id <> loadtest.id(2, 1);

with att as (
  insert into public.quiz_attempts (quiz_id, user_id, score, total_marks, started_at, submitted_at)
  select loadtest.id(5, 1), loadtest.user_id(n), (random() * 10)::int, 10, now() - interval '3 days', now() - interval '3 days'
  from generate_series(1, 2000) n, generate_series(1, 2) r returning id)
insert into public.quiz_answers (attempt_id, question_id, option_id, is_correct)
select att.id, loadtest.id(6, 100 + i), loadtest.id(7, (100 + i) * 10 + 1), true from att, generate_series(1, 10) i;

insert into public.notifications (user_id, type, title, message, is_read, created_at)
select loadtest.user_id(n), 'announcement', 'Notice ' || i, 'Message body', i < 12, now() - i * interval '1 day'
from generate_series(1, 2000) n, generate_series(1, 15) i;

analyze;
select (select count(*) from public.profiles) profiles, (select count(*) from public.courses) courses,
       (select count(*) from public.lessons) lessons, (select count(*) from public.enrollments) enrollments,
       (select count(*) from public.lesson_progress) progress, (select count(*) from public.quiz_answers) quiz_answers,
       (select count(*) from public.notifications) notifications, (select count(*) from public.payments) payments;
