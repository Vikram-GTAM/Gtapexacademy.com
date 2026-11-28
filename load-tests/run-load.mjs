// Staged load test on the isolated gtapex_loadtest database.
//   node run-load.mjs           full plan (about 41 minutes)
//   node run-load.mjs --quick   every stage for 15 s, to check the runner works
//
// How a virtual user is modelled: one student session that opens a page every 2-8 s (5 s on average) - far busier
// than a student watching a lesson video. Supabase's API server does not give each user a database connection;
// it shares a small pool, so requests here run over a fixed pool of POOL connections, like the real thing.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DB, HERE, runPg, spawnPg, sql } from "./lib.mjs";
import { spawn } from "node:child_process";

const QUICK = process.argv.includes("--quick");
const POOL = 15;
const THINK_SECONDS = 5;
const REPORTS = join(HERE, "reports");
const RAW = join(REPORTS, "raw");
rmSync(RAW, { recursive: true, force: true });
mkdirSync(RAW, { recursive: true });

// Share of page views per action (100 in total).
const MIX = [
  ["public_home", 5], ["public_course", 3], ["admin", 2],
  ["session", 15],
  ["dashboard", 10], ["my_courses", 5], ["bell", 5],
  ["learn", 15], ["course_signed_in", 5], ["live", 5],
  ["my_quizzes", 5], ["quiz_untimed", 5], ["quiz_timed", 5],
  ["complete", 7], ["uncomplete", 3],
  ["payment", 5],
];
const T = (s) => (QUICK ? 15 : s);
const PLAN = [
  { name: "1-smoke", vus: 5, seconds: T(120) },
  { name: "2-initial", vus: 25, seconds: T(180) },
  { name: "3-medium", vus: 50, seconds: T(300) },
  { name: "4-target", vus: 100, seconds: T(600) },
  { name: "5-sustained", vus: 100, seconds: T(900) },
  { name: "6a-spike-33", vus: 33, seconds: QUICK ? 5 : 10 },
  { name: "6b-spike-66", vus: 66, seconds: QUICK ? 5 : 10 },
  { name: "6c-spike-100", vus: 100, seconds: QUICK ? 5 : 10 },
  { name: "6d-spike-hold", vus: 100, seconds: T(60) },
  { name: "7-recovery", vus: 10, seconds: T(120) },
  // Capacity: no think time at all, as fast as the pool allows. Not a user count: the ceiling.
  { name: "8-capacity-pool15", vus: null, pool: POOL, seconds: T(60) },
  { name: "9-capacity-pool60", vus: null, pool: 60, seconds: T(60) },
];

const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : null);
const stats = (ms) => {
  const s = [...ms].sort((a, b) => a - b);
  const r = (x) => (x == null ? null : Math.round(x * 10) / 10);
  return { count: s.length, avg: r(s.reduce((a, b) => a + b, 0) / (s.length || 1)), p50: r(pct(s, 50)), p90: r(pct(s, 90)), p95: r(pct(s, 95)), p99: r(pct(s, 99)), max: r(s.at(-1)) };
};
const counts = () => Object.fromEntries(sql(`select 'attempts', count(*) from public.quiz_attempts union all select 'submitted', count(*) from public.quiz_attempts where submitted_at is not null
  union all select 'answers', count(*) from public.quiz_answers union all select 'payments', count(*) from public.payments union all select 'progress', count(*) from public.lesson_progress`)
  .split("\n").map((l) => l.split("|")).map(([k, v]) => [k, Number(v)]));
const dbStats = () => { const [c, r, d, h, rd, tmp] = sql(`select xact_commit, xact_rollback, deadlocks, blks_hit, blks_read, temp_bytes from pg_stat_database where datname = '${DB}'`).split("|").map(Number); return { commits: c, rollbacks: r, deadlocks: d, cache_hit: h, disk_read: rd, temp_bytes: tmp }; };

function monitor(stage) {
  // Machine: CPU, free memory, and the database server's processes. Database: active queries and lock waits.
  // "\Processor(_Total)" reads 100% on this computer even when idle, so the Processor Information counter is used.
  const perf = spawn("typeperf", ["\\Processor Information(_Total)\\% Processor Time", "\\Memory\\Available MBytes", "\\Process(postgres*)\\% Processor Time",
    "\\Process(postgres*)\\Working Set - Private", "\\Process(pgbench*)\\% Processor Time", "-si", "2", "-f", "CSV", "-o", join(RAW, `${stage}-machine.csv`), "-y"], { stdio: "ignore" });
  const watch = join(RAW, `${stage}-db-activity.txt`);
  const act = spawnPg("psql", ["-d", DB, "-X", "-q", "-t", "-A", "-o", watch, "-c",
    `select to_char(now(), 'HH24:MI:SS'), count(*) filter (where state = 'active'), count(*) filter (where wait_event_type = 'Lock'), count(*) from pg_stat_activity where datname = '${DB}' and pid <> pg_backend_pid() \\watch 1`], { stdio: "ignore" });
  return () => { perf.kill(); act.kill(); };
}

function machineSummary(stage) {
  let text;
  try { text = readFileSync(join(RAW, `${stage}-machine.csv`), "utf8"); } catch { return null; }
  const lines = text.trim().split(/\r?\n/).map((l) => l.split('","').map((x) => x.replace(/"/g, "")));
  if (lines.length < 3) return null;
  const head = lines[0];
  const rows = lines.slice(1).map((r) => r.map(Number));
  const cols = (re) => head.map((h, i) => (re.test(h) ? i : -1)).filter((i) => i >= 0);
  const sumCols = (r, idx) => idx.reduce((a, i) => a + (Number.isFinite(r[i]) ? r[i] : 0), 0);
  const cpu = cols(/Processor Information\(_Total\)/), mem = cols(/Available MBytes/), pgCpu = cols(/postgres.*% Processor/), pgMem = cols(/postgres.*Working Set/), pbCpu = cols(/pgbench.*% Processor/);
  const series = rows.map((r) => ({ cpu: sumCols(r, cpu), free: sumCols(r, mem), pgCpu: sumCols(r, pgCpu), pgMemMb: sumCols(r, pgMem) / 1048576, pbCpu: sumCols(r, pbCpu) }));
  const avg = (k) => Math.round(series.reduce((a, s) => a + s[k], 0) / series.length);
  const max = (k) => Math.round(Math.max(...series.map((s) => s[k])));
  const cores = Number(process.env.NUMBER_OF_PROCESSORS ?? 1);
  return { samples: series.length, machine_cpu_avg_pct: avg("cpu"), machine_cpu_max_pct: max("cpu"), free_ram_min_mb: Math.round(Math.min(...series.map((s) => s.free))),
    postgres_cpu_avg_pct_of_machine: Math.round(avg("pgCpu") / cores), postgres_cpu_max_pct_of_machine: Math.round(max("pgCpu") / cores),
    postgres_ram_start_mb: Math.round(series[0].pgMemMb), postgres_ram_end_mb: Math.round(series.at(-1).pgMemMb), postgres_ram_max_mb: max("pgMemMb"),
    load_generator_cpu_avg_pct_of_machine: Math.round(avg("pbCpu") / cores) };
}

function activitySummary(stage) {
  let lines = [];
  try { lines = readFileSync(join(RAW, `${stage}-db-activity.txt`), "utf8").split(/\r?\n/).filter((l) => /^\d\d:/.test(l)); } catch { /* none */ }
  const v = lines.map((l) => l.split("|").map(Number));
  return { samples: v.length, max_active_queries: Math.max(0, ...v.map((x) => x[1])), max_waiting_on_locks: Math.max(0, ...v.map((x) => x[2])), lock_wait_samples: v.filter((x) => x[2] > 0).length };
}

function runStage(st) {
  const pool = st.pool ?? POOL;
  const args = ["-n", "-M", "prepared", "-c", String(pool), "-j", "4", "-T", String(st.seconds), "-r", "-P", "10", "--failures-detailed",
    "-l", "--log-prefix", join(RAW, `${st.name}-tx`)];
  if (st.vus) args.push("-R", String(st.vus / THINK_SECONDS));
  for (const [f, w] of MIX) args.push("-f", `${join(HERE, "db", "scenarios", f + ".sql")}@${w}`);
  args.push(DB);
  const c0 = counts(), d0 = dbStats();
  const stop = monitor(st.name);
  const t0 = Date.now();
  const r = runPg("pgbench", args);
  stop();
  const elapsed = (Date.now() - t0) / 1000;
  const c1 = counts(), d1 = dbStats();
  writeFileSync(join(RAW, `${st.name}-pgbench.txt`), r.stdout + "\n" + r.stderr);

  // Per-transaction log: client tx_no time_us script_no epoch epoch_us [lag_us]. Failed ones are logged as "failed".
  const per = MIX.map(() => []);
  let failedLogged = 0;
  for (const f of readdirSync(RAW).filter((x) => x.startsWith(`${st.name}-tx`))) {
    for (const line of readFileSync(join(RAW, f), "utf8").split("\n")) {
      const p = line.trim().split(/\s+/);
      if (p.length < 4) continue;
      if (!/^\d+$/.test(p[2])) { failedLogged++; continue; }
      per[Number(p[3])].push(Number(p[2]) / 1000);
    }
  }
  const all = per.flat();
  const out = r.stdout + r.stderr;
  const processed = Number(out.match(/actually processed: (\d+)/)?.[1] ?? all.length);
  const failed = Number(out.match(/number of failed transactions: (\d+)/)?.[1] ?? 0);
  const aborted = (out.match(/aborted in command/g) ?? []).length;
  const n = (name) => per[MIX.findIndex(([f]) => f === name)].length;
  const expected = { attempts: n("quiz_untimed") + n("quiz_timed"), payments: n("payment") };
  const writes = { new_quiz_attempts: c1.attempts - c0.attempts, expected_quiz_attempts: expected.attempts, new_submitted: c1.submitted - c0.submitted,
    new_answer_rows: c1.answers - c0.answers, expected_answer_rows: expected.attempts * 10, new_payments: c1.payments - c0.payments, expected_payments: expected.payments };
  writes.all_writes_saved = writes.new_quiz_attempts === writes.expected_quiz_attempts && writes.new_submitted === writes.expected_quiz_attempts &&
    writes.new_answer_rows === writes.expected_answer_rows && writes.new_payments === writes.expected_payments;
  const result = {
    stage: st.name, virtual_users: st.vus, pool, seconds: st.seconds, elapsed_s: Math.round(elapsed),
    page_views: processed, page_views_per_s: Math.round((processed / st.seconds) * 10) / 10,
    rpc_calls_per_s: Math.round(((all.length ? Number(out.match(/^\s*number of transactions.*$/m) ? 0 : 0) : 0) || 0)),
    failed, aborted_clients: aborted, failed_rate_pct: processed + failed ? Math.round((failed / (processed + failed)) * 10000) / 100 : 0,
    late_or_failed_in_log: failedLogged,
    latency_ms_all: stats(all),
    latency_ms_by_action: Object.fromEntries(MIX.map(([f], i) => [f, stats(per[i])])),
    writes,
    database: { commits: d1.commits - d0.commits, rollbacks: d1.rollbacks - d0.rollbacks, deadlocks: d1.deadlocks - d0.deadlocks,
      cache_hit_pct: Math.round(((d1.cache_hit - d0.cache_hit) / Math.max(1, d1.cache_hit - d0.cache_hit + d1.disk_read - d0.disk_read)) * 10000) / 100,
      temp_mb: Math.round((d1.temp_bytes - d0.temp_bytes) / 1048576), ...activitySummary(st.name) },
    machine: machineSummary(st.name),
  };
  // Requests: each request is one begin/commit pair in the scripts.
  result.rpc_calls_per_s = Math.round(((d1.commits - d0.commits) / st.seconds) * 10) / 10;
  return result;
}

const meta = { started_at: new Date().toISOString(), database: DB, pool: POOL, think_seconds_avg: THINK_SECONDS, mix: Object.fromEntries(MIX), quick: QUICK,
  machine: { cores: Number(process.env.NUMBER_OF_PROCESSORS), note: "Database, load generator and monitors all on this one computer." },
  data: sql(`select json_build_object('profiles', (select count(*) from public.profiles), 'courses', (select count(*) from public.courses), 'lessons', (select count(*) from public.lessons),
    'enrollments', (select count(*) from public.enrollments), 'lesson_progress', (select count(*) from public.lesson_progress), 'quiz_answers', (select count(*) from public.quiz_answers),
    'notifications', (select count(*) from public.notifications), 'payments', (select count(*) from public.payments))`) };
const results = [];
const save = () => writeFileSync(join(REPORTS, QUICK ? "load-results-quick.json" : "load-results.json"), JSON.stringify({ ...meta, finished_at: new Date().toISOString(), results }, null, 2));
for (const st of PLAN) {
  console.log(`\n=== ${st.name}: ${st.vus ?? "no think time"} ${st.vus ? "virtual users" : ""}, ${st.seconds}s, pool ${st.pool ?? POOL}`);
  const r = runStage(st);
  results.push(r);
  save();
  const a = r.latency_ms_all;
  console.log(`page views ${r.page_views} (${r.page_views_per_s}/s), requests ${r.rpc_calls_per_s}/s, failed ${r.failed} (${r.failed_rate_pct}%), aborted ${r.aborted_clients}`);
  console.log(`latency ms: avg ${a.avg} p50 ${a.p50} p90 ${a.p90} p95 ${a.p95} p99 ${a.p99} max ${a.max}`);
  console.log(`writes saved: ${r.writes.all_writes_saved}  deadlocks ${r.database.deadlocks}  lock-wait samples ${r.database.lock_wait_samples}  machine CPU avg ${r.machine?.machine_cpu_avg_pct}%  postgres RAM ${r.machine?.postgres_ram_start_mb}->${r.machine?.postgres_ram_end_mb} MB`);
  // Stop before heavier stages if this one went badly.
  if (st.vus && (r.failed_rate_pct > 1 || r.aborted_clients > 0 || (a.p95 ?? 0) > 2000 || !r.writes.all_writes_saved)) {
    console.log(`STOPPING: ${st.name} failed the safety check, so heavier stages were not run.`);
    break;
  }
}
console.log("\nSaved", join(REPORTS, QUICK ? "load-results-quick.json" : "load-results.json"));
