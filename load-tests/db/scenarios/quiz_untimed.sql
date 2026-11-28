-- Untimed quiz: open it, then submit (graded on the server)
\set u random(1, 100)
\set pick random(1, 4)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.get_quiz(loadtest.id(5, 1));
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.submit_quiz(loadtest.id(5, 1), loadtest.answers(1, :pick));
commit;
