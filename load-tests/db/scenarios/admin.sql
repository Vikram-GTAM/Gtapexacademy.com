-- Admin: dashboard, students list, payments list
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(999999), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.admin_dashboard();
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(999999), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.admin_students(null, null, 1, 20);
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(999999), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.admin_payments(null, null, 1, 20);
commit;
