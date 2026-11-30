// Build size check: prints the size of every file in dist/ (raw + gzip) and fails above the budget.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const DIR = process.argv[2] ?? "dist";
const BUDGET_GZIP_KB = Number(process.env.SIZE_BUDGET_KB ?? 1500); // whole app incl. all content, gzipped
const APP_JS_BUDGET_GZIP_KB = 150; // app code without content

const files = [];
const walk = (d) => readdirSync(d).forEach((n) => { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk(DIR);
let raw = 0, gz = 0;
const rows = files.map((f) => {
  const buf = readFileSync(f);
  const g = gzipSync(buf).length;
  raw += buf.length; gz += g;
  return { f: relative(DIR, f), raw: buf.length, g };
}).sort((a, b) => b.raw - a.raw);
const kb = (n) => (n / 1024).toFixed(1).padStart(8) + " kB";
console.log("\nBuild size (dist/):");
for (const r of rows) console.log(`${kb(r.raw)} ${kb(r.g)} gz  ${r.f}`);
console.log(`${kb(raw)} ${kb(gz)} gz  RAZEM`);
const appJs = rows.filter((r) => r.f.endsWith(".js") && !r.f.includes("content")).reduce((s, r) => s + r.g, 0);
let fail = false;
if (gz / 1024 > BUDGET_GZIP_KB) { console.error(`Przekroczony budżet: ${(gz / 1024).toFixed(0)} kB gz > ${BUDGET_GZIP_KB} kB`); fail = true; }
if (appJs / 1024 > APP_JS_BUDGET_GZIP_KB) { console.error(`Kod aplikacji: ${(appJs / 1024).toFixed(0)} kB gz > ${APP_JS_BUDGET_GZIP_KB} kB`); fail = true; }
if (fail) process.exit(1);
console.log(`OK (budżet: całość ≤ ${BUDGET_GZIP_KB} kB gz, kod aplikacji ≤ ${APP_JS_BUDGET_GZIP_KB} kB gz)\n`);
