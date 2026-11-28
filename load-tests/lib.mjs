// Shared helpers. The database address comes from tests/supabase-local/.env (TEST_DATABASE_URL), never from this file.
import { spawnSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..");
export const DB = "gtapex_loadtest";
const BIN = process.env.PG_BIN ?? "C:/Program Files/PostgreSQL/18/bin";
const exe = (name) => (existsSync(join(BIN, name + ".exe")) ? join(BIN, name + ".exe") : name);

function adminUrl() {
  const env = join(ROOT, "tests", "supabase-local", ".env");
  const line = existsSync(env) && readFileSync(env, "utf8").split(/\r?\n/).find((l) => l.startsWith("TEST_DATABASE_URL="));
  const url = process.env.TEST_DATABASE_URL ?? (line ? line.slice("TEST_DATABASE_URL=".length).trim() : "");
  if (!url) throw new Error("Set TEST_DATABASE_URL (see tests/supabase-local/.env.example).");
  const u = new URL(url);
  // Safety: this suite writes thousands of rows, so it only ever talks to a database on this computer.
  if (!["localhost", "127.0.0.1", "::1"].includes(u.hostname)) throw new Error(`Refusing to run against ${u.hostname}: local PostgreSQL only.`);
  return u;
}

const u = adminUrl();
export const conn = { host: u.hostname, port: u.port || "5432", user: decodeURIComponent(u.username || "postgres") };
export const pgEnv = { ...process.env, PGPASSWORD: decodeURIComponent(u.password), PGHOST: conn.host, PGPORT: conn.port, PGUSER: conn.user };

export function psql(db, args, { input } = {}) {
  const r = spawnSync(exe("psql"), ["-d", db, "-v", "ON_ERROR_STOP=1", "-X", "-q", "-t", "-A", ...args], { env: pgEnv, encoding: "utf8", input, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`psql failed: ${(r.stderr || r.stdout).slice(0, 2000)}`);
  return r.stdout.trim();
}
export const sql = (query, db = DB) => psql(db, ["-c", query]);
export const spawnPg = (name, args, opts = {}) => spawn(exe(name), args, { env: pgEnv, ...opts });
export const runPg = (name, args, opts = {}) => spawnSync(exe(name), args, { env: pgEnv, encoding: "utf8", maxBuffer: 256 << 20, ...opts });
