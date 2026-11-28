-- Home page: course catalogue and categories (signed out)
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.list_courses(null, null, null, 'newest', false, 1, 60);
commit;
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select public.course_categories();
commit;
