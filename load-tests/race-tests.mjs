// Duplicate requests fired at the same moment: double clicks, retried webhooks, two tabs.
// Runs only on the isolated gtapex_loadtest database (see setup-db.mjs). Writes reports/race-results.json.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DB, HERE, runPg, sql } from "./lib.mjs";

const tmp = mkdtempSync(join(tmpdir(), "gtapex-race-"));
const asUser = (n, call) => `begin;
select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(${n}), 'role', 'authenticated')::text, true);
set local role authenticated;
${call};
commit;
`;
const asService = (call) => `begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
${call};
commit;
`;

// Every client connects first, then all run the same request once, together.
function fire(name, script, clients) {
  const f = join(tmp, name + ".sql");
  writeFileSync(f, script);
  const r = runPg("pgbench", ["-n", "-M", "prepared", "-c", String(clients), "-j", String(clients), "-t", "1", "-f", f, DB]);
  const out = r.stdout + r.stderr;
  const errors = {};
  for (const m of out.matchAll(/ERROR:\s+(.+)/g)) if (!/prepared statement .* does not exist/.test(m[1])) errors[m[1].trim()] = (errors[m[1].trim()] ?? 0) + 1;
  const ok = Number(out.match(/number of transactions actually processed: (\d+)/)?.[1] ?? 0);
  return { clients, succeeded: ok, errors };
}

const results = [];
const check = (name, pass, detail) => { results.push({ name, pass, ...detail }); console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      ${JSON.stringify(detail)}`); };

// 1. One quiz attempt submitted 30 times at once (double click, two tabs, retry).
const attempt = sql(`select set_config('request.jwt.claims', json_build_object('sub', loadtest.user_id(7))::text, false); select public.start_quiz(loadtest.id(5, 2)) ->> 'attempt_id'`).split("\n").pop();
let r = fire("quiz", asUser(7, `select public.submit_quiz(loadtest.id(5, 2), loadtest.answers(2, 1), '${attempt}')`), 30);
let rows = Number(sql(`select count(*) from public.quiz_answers where attempt_id = '${attempt}'`));
check("Quiz attempt submitted 30 times at once is graded once", r.succeeded === 1 && rows === 10, { ...r, answer_rows_saved: rows, expected_answer_rows: 10 });

// 2. Same lesson marked complete 50 times at once.
sql(`delete from public.lesson_progress where user_id = loadtest.user_id(8) and lesson_id = loadtest.id(4, 10101)`);
r = fire("complete", asUser(8, `select public.complete_lesson(loadtest.id(4, 10101))`), 50);
rows = Number(sql(`select count(*) from public.lesson_progress where user_id = loadtest.user_id(8) and lesson_id = loadtest.id(4, 10101)`));
check("Lesson marked complete 50 times at once", r.succeeded === 50 && rows === 1, { ...r, progress_rows: rows });

// 3. Free course enrolled 30 times at once.
sql(`insert into public.courses (id, title, slug, price, is_published) values (loadtest.id(2, 90), 'Race free course', 'race-free', 0, true) on conflict do nothing`);
r = fire("enroll", asUser(9, `select public.enroll_free_course(loadtest.id(2, 90))`), 30);
rows = Number(sql(`select count(*) from public.enrollments where user_id = loadtest.user_id(9) and course_id = loadtest.id(2, 90)`));
const enrollNotes = Number(sql(`select count(*) from public.notifications where user_id = loadtest.user_id(9) and title = 'Enrolled in Race free course'`));
const friendly = Object.keys(r.errors).every((e) => /already enrolled/i.test(e));
check("Free course enrolled 30 times at once", rows === 1 && enrollNotes === 1 && friendly, { ...r, enrollments: rows, notifications: enrollNotes, all_errors_friendly: friendly });

// 4. Razorpay webhook and browser confirm the same payment 30 times at once.
sql(`insert into public.payments (user_id, course_id, amount, status, razorpay_order_id) values (loadtest.user_id(10), loadtest.id(2, 9), 23999, 'created', 'order_race_1')`);
r = fire("paid", asService(`select public.payment_mark_paid('order_race_1', 'pay_race_1', null, null)`), 30);
const paid = sql(`select (select count(*) from public.enrollments where user_id = loadtest.user_id(10) and course_id = loadtest.id(2, 9)) || ',' ||
  (select count(*) from public.notifications where user_id = loadtest.user_id(10) and type = 'payment') || ',' ||
  (select count(*) from public.notifications where type = 'payment' and title = 'New payment received' and message like 'Load Student 10 %')`).split(",").map(Number);
check("Same payment confirmed 30 times at once (duplicate webhooks)", r.succeeded === 30 && paid[0] === 1 && paid[1] === 1 && paid[2] === 1, { ...r, enrollments: paid[0], student_notifications: paid[1], admin_notifications: paid[2] });

// 5. Certificate requested 30 times at once.
sql(`insert into public.courses (id, title, slug, price, is_published) values (loadtest.id(2, 91), 'Race cert course', 'race-cert', 0, true) on conflict do nothing;
     insert into public.course_modules (id, course_id, title) values (loadtest.id(3, 9101), loadtest.id(2, 91), 'M') on conflict do nothing;
     insert into public.lessons (id, module_id, title) values (loadtest.id(4, 910101), loadtest.id(3, 9101), 'Only lesson') on conflict do nothing;
     insert into public.enrollments (user_id, course_id) values (loadtest.user_id(11), loadtest.id(2, 91)) on conflict do nothing;
     insert into public.lesson_progress (user_id, lesson_id) values (loadtest.user_id(11), loadtest.id(4, 910101)) on conflict do nothing;`);
r = fire("cert", asUser(11, `select public.generate_certificate(loadtest.id(2, 91))`), 30);
rows = Number(sql(`select count(*) from public.certificates where user_id = loadtest.user_id(11) and course_id = loadtest.id(2, 91)`));
check("Certificate requested 30 times at once", rows === 1 && r.succeeded === 30, { ...r, certificates: rows });

// 6. Two students' writes never touch each other: 40 different students submit the same quiz at once.
const before = Number(sql(`select count(*) from public.quiz_attempts where quiz_id = loadtest.id(5, 1) and user_id in (select loadtest.user_id(n) from generate_series(21, 60) n)`));
const f = join(tmp, "many.sql");
writeFileSync(f, `\\set u 20 + :client_id + 1\n` + asUser(":u", `select public.submit_quiz(loadtest.id(5, 1), loadtest.answers(1, 1))`));
const m = runPg("pgbench", ["-n", "-M", "prepared", "-c", "40", "-j", "40", "-t", "1", "-f", f, DB]);
const after = sql(`select count(*) || ',' || count(*) filter (where score = 10) from public.quiz_attempts where quiz_id = loadtest.id(5, 1) and user_id in (select loadtest.user_id(n) from generate_series(21, 60) n)`).split(",").map(Number);
const processed = Number((m.stdout + m.stderr).match(/actually processed: (\d+)/)?.[1] ?? 0);
check("40 students submit the same quiz at once, each graded on their own", processed === 40 && after[0] - before === 40, { succeeded: processed, new_attempts: after[0] - before });

writeFileSync(join(HERE, "reports", "race-results.json"), JSON.stringify({ ran_at: new Date().toISOString(), database: DB, results }, null, 2));
console.log(`\n${results.filter((x) => x.pass).length} of ${results.length} passed`);
