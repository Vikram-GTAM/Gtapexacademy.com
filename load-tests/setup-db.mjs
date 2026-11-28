// Builds the isolated load-test database: Supabase stand-in + every real migration + 2,000 test students.
// Only ever creates or replaces the database called gtapex_loadtest on local PostgreSQL.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { DB, HERE, ROOT, psql } from "./lib.mjs";

psql("postgres", ["-c", `drop database if exists ${DB} with (force)`]);
psql("postgres", ["-c", `create database ${DB}`]);
const migrations = join(ROOT, "supabase", "migrations");
const files = [
  join(ROOT, "tests", "supabase-local", "00_supabase_stub.sql"),
  ...readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort().map((f) => join(migrations, f)),
  join(HERE, "db", "loadtest-data.sql"),
];
for (const f of files) {
  const t = Date.now();
  const out = psql(DB, ["-f", f]);
  console.log(`ok  ${f.slice(ROOT.length + 1)}  ${Date.now() - t} ms${out && f.endsWith("loadtest-data.sql") ? "\n    " + out : ""}`);
}
