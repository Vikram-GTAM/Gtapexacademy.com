-- Checkout that the student abandons. The payments Edge Function (service role) checks the course and records the
-- order; Razorpay itself is never called. Then the student's browser reports the payment as failed.
\set u random(1, 100)
begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
select public.payment_prepare(loadtest.user_id(:u), loadtest.id(2, 10));
commit;
select 'order_lt_' || gen_random_uuid() as oid \gset
begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
select public.payment_record_order(loadtest.user_id(:u), loadtest.id(2, 10), 23999, :oid);
commit;
begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(:u), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.mark_payment_failed(:oid);
commit;
