-- Course detail page (signed out)
\set k random(1, 10)
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.get_course(loadtest.id(2, :k));
commit;
