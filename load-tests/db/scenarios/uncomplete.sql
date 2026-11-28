-- Undo a lesson completion
\set u random(1, 100)
\set m random(1, 5)
\set l random(1, 8)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.uncomplete_lesson(loadtest.id(4, 10000 + :m * 100 + :l));
commit;
