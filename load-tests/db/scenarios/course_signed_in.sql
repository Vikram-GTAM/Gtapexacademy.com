-- Course detail page (signed in)
\set u random(1, 100)
\set k random(1, 10)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.get_course(loadtest.id(2, :k));
commit;
