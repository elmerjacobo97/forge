#!/usr/bin/env node
// One-time InsForge -> Supabase import of public data.
// Usage: node scripts/import-to-supabase.mjs <dump.sql.gz> <out-dir>
// Writes one SQL file per table (outside the repo), then load each with:
//   supabase db query --linked --file <out-dir>/<table>.sql
// Inserts are idempotent (ON CONFLICT DO NOTHING), so a failed run can be retried.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const [dumpPath, outDir] = process.argv.slice(2);
if (!dumpPath || !outDir) {
  console.error("usage: import-to-supabase.mjs <dump.sql.gz> <out-dir>");
  process.exit(1);
}

const dump = gunzipSync(readFileSync(dumpPath)).toString("utf8");
const lines = dump.split("\n");

function block(table) {
  const start = lines.findIndex(
    (l) => l.startsWith(`COPY public.${table} (`) && l.endsWith(" FROM stdin;"),
  );
  if (start === -1) return null;
  const columns = lines[start]
    .match(/^COPY \S+ \((.*)\) FROM stdin;$/)[1]
    .split(", ")
    .map((c) => c.replace(/^"(.*)"$/, "$1"));
  const rows = [];
  for (let i = start + 1; i < lines.length && lines[i] !== "\\."; i++) rows.push(lines[i]);
  return { columns, rows };
}

function unescape(s) {
  return s.replace(/\\(x[0-9a-fA-F]{2}|[0-7]{1,3}|.)/g, (_, e) => {
    if (e[0] === "x") return String.fromCharCode(parseInt(e.slice(1), 16));
    if (/^[0-7]+$/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" }[e] ?? e;
  });
}

function literal(raw) {
  return raw === "\\N" ? "NULL" : `'${unescape(raw).replaceAll("'", "''")}'`;
}

const tables = [...dump.matchAll(/^COPY public\.([a-z_]+) \(/gm)].map((m) => m[1]);
if (tables.length === 0) throw new Error("no COPY public.* blocks found");

mkdirSync(outDir, { recursive: true });
for (const table of tables) {
  const data = block(table);
  if (!data) continue;
  const cols = data.columns.map((c) => `"${c.replaceAll('"', '""')}"`).join(", ");
  const values = data.rows
    .map((row) => {
      const parts = row.split("\t");
      if (parts.length !== data.columns.length) {
        throw new Error(`${table}: expected ${data.columns.length} columns, got ${parts.length}`);
      }
      return `(${parts.map(literal).join(", ")})`;
    })
    .join(",\n  ");
  const sql = values
    ? `begin;\nset local session_replication_role = replica;\ninsert into public."${table}" (${cols}) values\n  ${values}\non conflict do nothing;\ncommit;\n`
    : "";
  const path = join(outDir, `${table}.sql`);
  writeFileSync(path, sql, { mode: 0o600 });
  if (values) {
    console.log(`${table}: ${data.rows.length} rows -> ${path}`);
  } else {
    console.log(`${table}: 0 rows, skipped`);
  }
}
