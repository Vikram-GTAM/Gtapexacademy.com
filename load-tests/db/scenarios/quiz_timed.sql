-- Timed quiz: start (timer begins), then submit that attempt
\set u random(1, 100)
\set pick random(1, 4)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.start_quiz(loadtest.id(5, 2)) ->> 'attempt_id' as attempt \gset
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.submit_quiz(loadtest.id(5, 2), loadtest.answers(2, :pick), (:attempt)::uuid);
commit;
