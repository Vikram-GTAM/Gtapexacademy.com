-- Course player: lessons with progress, then assignments, live classes and quizzes
\set u random(1, 100)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.course_lessons(loadtest.id(2, 1));
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.student_course_content(loadtest.id(2, 1));
commit;
