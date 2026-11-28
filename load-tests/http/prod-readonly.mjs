// READ-ONLY checks against the live site (Vercel) and the live Supabase project. Never signs in, never writes.
//   node http/prod-readonly.mjs [virtualUsers=5] [seconds=120]
// Uses only the public Supabase address and publishable key from frontend/.env (the same ones every visitor's browser gets).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, ROOT } from "../lib.mjs";

const VUS = Number(process.argv[2] ?? 5);
const SECONDS = Number(process.argv[3] ?? 120);
if (VUS > 5 || SECONDS > 120) throw new Error("Production is limited to 5 virtual users for 2 minutes. Larger runs need the owner's approval.");
const env = Object.fromEntries(readFileSync(join(ROOT, "frontend", ".env"), "utf8").split(/\r?\n/).filter((l) => /^VITE_SUPABASE_(URL|ANON_KEY)=/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY;
const SITE = process.env.SITE_URL ?? "https://gtapex-academy.vercel.app";
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

const samples = {};
const errors = [];
async function timed(name, url, init = {}) {
  const t = performance.now();
  try {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
    const body = await r.text();
    const ms = performance.now() - t;
    (samples[name] ??= []).push({ ms, status: r.status, bytes: body.length });
    if (!r.ok) errors.push({ name, status: r.status, body: body.slice(0, 200) });
    return { status: r.status, body };
  } catch (e) {
    (samples[name] ??= []).push({ ms: performance.now() - t, status: 0, bytes: 0 });
    errors.push({ name, status: 0, body: String(e).slice(0, 200) });
    return { status: 0, body: "" };
  }
}
const rpc = (name, args = {}) => timed(`api ${name}`, `${API}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(args) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One visitor: home page, maybe the catalogue, then a course page, with 3-5 s between pages.
const home = await timed("site /", SITE + "/");
const asset = home.body.match(/\/assets\/index-[^"]+\.js/)?.[0];
const list = JSON.parse((await rpc("list_courses", { p_sort: "newest", p_page_size: 60 })).body || "{}");
const ids = (list.items ?? []).map((c) => c.id);
console.log(`live catalogue: ${ids.length} courses; main script ${asset ?? "not found"}`);
const end = Date.now() + SECONDS * 1000;
async function visitor(v) {
  await sleep(v * 700);
  while (Date.now() < end) {
    await timed("site /", SITE + "/");
    if (asset) await timed("site main script", SITE + asset);
    await rpc("list_courses", { p_sort: "newest", p_page_size: 60 });
    await rpc("course_categories");
    await sleep(3000 + Math.random() * 2000);
    if (ids.length) await rpc("get_course", { p_course_id: ids[Math.floor(Math.random() * ids.length)] });
    await sleep(3000 + Math.random() * 2000);
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: VUS }, (_, v) => visitor(v)));
const secs = (Date.now() - t0) / 1000;

const pct = (s, p) => s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
const summary = Object.fromEntries(Object.entries(samples).map(([k, v]) => {
  const ms = v.map((x) => x.ms).sort((a, b) => a - b), r = (x) => Math.round(x);
  return [k, { requests: v.length, failed: v.filter((x) => x.status < 200 || x.status >= 400).length, avg: r(ms.reduce((a, b) => a + b, 0) / ms.length),
    p50: r(pct(ms, 50)), p90: r(pct(ms, 90)), p95: r(pct(ms, 95)), p99: r(pct(ms, 99)), max: r(ms.at(-1)), kb: Math.round(v[0].bytes / 1024) }];
}));

// Access checks a signed-out visitor must fail. Reads and refused calls only.
const denied = {};
for (const [name, args] of [["admin_dashboard", {}], ["admin_students", {}], ["student_dashboard", {}], ["get_me", {}], ["payment_mark_paid", { p_order_id: "order_x", p_payment_id: "pay_x" }],
  ["payment_prepare", { p_user_id: "00000000-0000-0000-0000-000000000000", p_course_id: "00000000-0000-0000-0000-000000000000" }]]) {
  const r = await fetch(`${API}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(args) });
  denied[`rpc ${name}`] = { status: r.status, refused: r.status >= 400 };
}
for (const table of ["profiles", "payments", "quiz_options", "enrollments", "notifications", "contact_messages"]) {
  const r = await fetch(`${API}/rest/v1/${table}?select=*&limit=1`, { headers });
  const body = await r.text();
  denied[`table ${table}`] = { status: r.status, refused: r.status >= 400 || body.trim() === "[]" };
}

const out = { ran_at: new Date().toISOString(), target: { site: SITE, api: new URL(API).host }, virtual_users: VUS, seconds: Math.round(secs),
  total_requests: Object.values(samples).reduce((a, v) => a + v.length, 0), errors: errors.slice(0, 20), latency_ms: summary, signed_out_access_refused: denied };
writeFileSync(join(HERE, "reports", "prod-readonly-results.json"), JSON.stringify(out, null, 2));
console.table(summary);
console.log("errors:", errors.length);
console.table(Object.fromEntries(Object.entries(denied).map(([k, v]) => [k, `${v.status} ${v.refused ? "refused" : "ALLOWED"}`])));
