-- Notification bell (polls every 60 s on every signed-in page)
\set u random(1, 100)
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.list_notifications();
commit;
