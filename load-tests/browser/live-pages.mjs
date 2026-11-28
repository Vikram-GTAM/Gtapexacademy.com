// Real-browser check of the live site, read-only: page load times, JavaScript errors, failed requests, memory.
//   node browser/live-pages.mjs [siteUrl]
// Uses the Chrome or Edge already installed (no Playwright download); talks to it over the DevTools protocol.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HERE } from "../lib.mjs";

const SITE = process.argv[2] ?? "https://gtapex-academy.vercel.app";
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
if (!BROWSER) throw new Error("No Chrome or Edge found.");
const port = 9400 + Math.floor(Math.random() * 200);
const chrome = spawn(BROWSER, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "gtapex-browser-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch { /* starting */ } }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const waiting = new Map(); const events = [];
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m.result ?? m); waiting.delete(m.id); } else events.push(m); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
for (const d of ["Page", "Runtime", "Network", "Log", "Performance"]) await send(`${d}.enable`);

const PAGES = ["/", "/courses", "/courses/digital-marketing-professional", "/about", "/placements", "/contact", "/login", "/register", "/app/dashboard"];
const PROFILES = [
  { name: "desktop", width: 1440, height: 900, mobile: false, network: null },
  // A typical Indian mobile connection: about 9 Mbps down, 1.5 Mbps up, 150 ms round trip, 4x slower CPU.
  { name: "mobile-4g", width: 390, height: 844, mobile: true, network: { latency: 150, downloadThroughput: 1.1e6, uploadThroughput: 1.9e5 }, cpu: 4 },
];
const results = [];
for (const prof of PROFILES) {
  await send("Emulation.setDeviceMetricsOverride", { width: prof.width, height: prof.height, deviceScaleFactor: 1, mobile: prof.mobile });
  await send("Emulation.setCPUThrottlingRate", { rate: prof.cpu ?? 1 });
  await send("Network.emulateNetworkConditions", { offline: false, latency: prof.network?.latency ?? 0, downloadThroughput: prof.network?.downloadThroughput ?? -1, uploadThroughput: prof.network?.uploadThroughput ?? -1 });
  for (const path of PAGES) {
    await send("Network.clearBrowserCache");
    events.length = 0;
    const t0 = Date.now();
    await send("Page.navigate", { url: SITE + path });
    // Wait for the page to settle: content drawn and no network activity for a moment.
    let quietSince = Date.now(), seen = 0;
    while (Date.now() - t0 < 30000) {
      await sleep(250);
      const net = events.filter((m) => m.method?.startsWith("Network.")).length;
      if (net !== seen) { seen = net; quietSince = Date.now(); }
      if (Date.now() - quietSince > 1500 && (await ev("document.readyState")) === "complete") break;
    }
    const m = await ev(`(() => {
      const n = performance.getEntriesByType("navigation")[0] || {};
      const paint = Object.fromEntries(performance.getEntriesByType("paint").map((p) => [p.name, Math.round(p.startTime)]));
      const res = performance.getEntriesByType("resource");
      return { ttfb: Math.round(n.responseStart), domReady: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: paint["first-contentful-paint"],
        requests: res.length + 1, transferKb: Math.round((res.reduce((a, r) => a + (r.transferSize || 0), 0) + (n.transferSize || 0)) / 1024),
        heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, title: document.title, path: location.pathname,
        visibleText: document.body.innerText.trim().length };
    })()`);
    const lcp = await ev(`new Promise((r) => { let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) v = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); setTimeout(() => r(Math.round(v)), 100); })`);
    const jsErrors = events.filter((e) => e.method === "Runtime.exceptionThrown").map((e) => e.params.exceptionDetails.exception?.description?.split("\n")[0] ?? e.params.exceptionDetails.text);
    const consoleErrors = events.filter((e) => e.method === "Log.entryAdded" && e.params.entry.level === "error").map((e) => `${e.params.entry.text} ${e.params.entry.url ?? ""}`.trim());
    const failed = events.filter((e) => e.method === "Network.loadingFailed" && !e.params.canceled).map((e) => e.params.errorText);
    const bad = events.filter((e) => e.method === "Network.responseReceived" && e.params.response.status >= 400).map((e) => `${e.params.response.status} ${e.params.response.url}`);
    results.push({ profile: prof.name, page: path, settled_ms: Date.now() - t0, lcp, ...m, jsErrors, consoleErrors, failedRequests: failed, httpErrors: bad });
    console.log(`${prof.name.padEnd(9)} ${path.padEnd(40)} FCP ${String(m.fcp).padStart(5)}  LCP ${String(lcp).padStart(5)}  load ${String(m.load).padStart(5)} ms  ${String(m.transferKb).padStart(4)} KB  ${m.requests} req  heap ${m.heapMb} MB  errors ${jsErrors.length + consoleErrors.length + failed.length + bad.length}  -> ${m.path}`);
  }
}
writeFileSync(join(HERE, "reports", "browser-live-results.json"), JSON.stringify({ ran_at: new Date().toISOString(), site: SITE, browser: BROWSER, results }, null, 2));
const problems = results.filter((r) => r.jsErrors.length || r.consoleErrors.length || r.failedRequests.length || r.httpErrors.length);
for (const p of problems) console.log("PROBLEM", p.profile, p.page, JSON.stringify({ js: p.jsErrors, console: p.consoleErrors, failed: p.failedRequests, http: p.httpErrors }).slice(0, 400));
ws.close(); chrome.kill(); process.exit(0);
