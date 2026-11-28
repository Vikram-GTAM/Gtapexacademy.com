// Draws SVG charts from reports/load-results.json and the raw per-request logs.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { HERE } from "./lib.mjs";

const REPORTS = join(HERE, "reports"), RAW = join(REPORTS, "raw"), OUT = join(REPORTS, "charts");
mkdirSync(OUT, { recursive: true });
const data = JSON.parse(readFileSync(join(REPORTS, "load-results.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const W = 900, H = 360, L = 70, R = 20, T = 40, B = 80;
const frame = (title, yLabel, yMax, body, legend = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Segoe UI, Arial" font-size="12">
<rect width="100%" height="100%" fill="#fff"/><text x="${L}" y="22" font-size="15" font-weight="600">${esc(title)}</text>
${[0, 0.25, 0.5, 0.75, 1].map((f) => { const y = T + (H - T - B) * (1 - f); return `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#e5e7eb"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" fill="#555">${Math.round(yMax * f)}</text>`; }).join("")}
<text x="16" y="${T + (H - T - B) / 2}" transform="rotate(-90 16 ${T + (H - T - B) / 2})" text-anchor="middle" fill="#555">${esc(yLabel)}</text>
${body}${legend}</svg>`;

// 1. Response times per stage (p50, p95, p99).
const stages = data.results.filter((r) => r.virtual_users);
const yMax1 = Math.max(100, ...stages.map((s) => s.latency_ms_all.p99)) * 1.1;
const bw = (W - L - R) / stages.length;
const colors = { p50: "#16a34a", p95: "#f59e0b", p99: "#dc2626" };
let body = "";
stages.forEach((s, i) => {
  ["p50", "p95", "p99"].forEach((k, j) => {
    const v = s.latency_ms_all[k], h = ((H - T - B) * v) / yMax1, x = L + i * bw + 8 + j * ((bw - 16) / 3);
    body += `<rect x="${x}" y="${H - B - h}" width="${(bw - 16) / 3 - 2}" height="${h}" fill="${colors[k]}"><title>${k} ${v} ms</title></rect>`;
  });
  body += `<text x="${L + i * bw + bw / 2}" y="${H - B + 16}" text-anchor="middle">${esc(s.stage.replace(/^\w+-/, ""))}</text><text x="${L + i * bw + bw / 2}" y="${H - B + 30}" text-anchor="middle" fill="#555">${s.virtual_users} users</text>`;
});
const legend = Object.entries(colors).map(([k, c], i) => `<rect x="${W - 260 + i * 80}" y="12" width="12" height="12" fill="${c}"/><text x="${W - 244 + i * 80}" y="22">${k}</text>`).join("");
writeFileSync(join(OUT, "latency-by-stage.svg"), frame("Response time per page view, by stage (database, local)", "milliseconds", yMax1, body, legend));

// 2. Over time in the 15-minute sustained stage: p95 per 30 s, page views per s, and database memory.
const stage = "5-sustained";
const tx = [];
for (const f of readdirSync(RAW).filter((x) => x.startsWith(`${stage}-tx`))) for (const line of readFileSync(join(RAW, f), "utf8").split("\n")) {
  const p = line.trim().split(/\s+/); if (p.length >= 6 && /^\d+$/.test(p[2])) tx.push([Number(p[4]) + Number(p[5]) / 1e6, Number(p[2]) / 1000]);
}
if (tx.length) {
  const t0 = Math.min(...tx.map((x) => x[0])), bucket = 30, n = Math.ceil((Math.max(...tx.map((x) => x[0])) - t0 + 1) / bucket);
  const buckets = Array.from({ length: n }, () => []);
  for (const [t, ms] of tx) buckets[Math.floor((t - t0) / bucket)].push(ms);
  const p95 = buckets.map((b) => { const s = b.sort((a, c) => a - c); return s.length ? s[Math.floor(s.length * 0.95)] : 0; });
  const rate = buckets.map((b) => b.length / bucket);
  const yMax = Math.max(50, ...p95) * 1.15, xs = (i) => L + ((W - L - R) * (i + 0.5)) / n;
  const line = (vals, max, color) => `<polyline fill="none" stroke="${color}" stroke-width="2" points="${vals.map((v, i) => `${xs(i)},${H - B - ((H - T - B) * v) / max}`).join(" ")}"/>`;
  const ticks = buckets.map((_, i) => (i % 4 === 0 ? `<text x="${xs(i)}" y="${H - B + 16}" text-anchor="middle">${Math.round((i * bucket) / 60)} min</text>` : "")).join("");
  writeFileSync(join(OUT, "sustained-over-time.svg"), frame("100 users for 15 minutes: p95 response time per 30 s (orange) and page views per second (blue, scaled)", "milliseconds", yMax,
    line(p95, yMax, "#f59e0b") + line(rate, Math.max(...rate) * 1.6, "#2563eb") + ticks));
}
let csv = ""; try { csv = readFileSync(join(RAW, `${stage}-machine.csv`), "utf8"); } catch { /* none */ }
if (csv) {
  const rows = csv.trim().split(/\r?\n/).map((l) => l.split('","').map((x) => x.replace(/"/g, "")));
  const head = rows[0], idx = head.map((h, i) => (/postgres.*Working Set/.test(h) ? i : -1)).filter((i) => i >= 0);
  const mem = rows.slice(1).map((r) => idx.reduce((a, i) => a + (Number(r[i]) || 0), 0) / 1048576);
  const yMax = Math.max(...mem) * 1.3, xs = (i) => L + ((W - L - R) * i) / Math.max(1, mem.length - 1);
  const ticks = mem.map((_, i) => (i % 60 === 0 ? `<text x="${xs(i)}" y="${H - B + 16}" text-anchor="middle">${Math.round((i * 2) / 60)} min</text>` : "")).join("");
  writeFileSync(join(OUT, "sustained-db-memory.svg"), frame("Database server memory during the 15-minute run (leak check)", "MB", yMax,
    `<polyline fill="none" stroke="#7c3aed" stroke-width="2" points="${mem.map((v, i) => `${xs(i)},${H - B - ((H - T - B) * v) / yMax}`).join(" ")}"/>` + ticks));
}
console.log("charts:", readdirSync(OUT).join(", "));
