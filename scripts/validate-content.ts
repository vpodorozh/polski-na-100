/**
 * npm run validate:content                      → validates everything in src/content/
 * npm run validate:content -- <file> [<file>…]  → validates only the given file(s)
 * Options:
 *   --strict          warnings also make the command fail (exit code 1)
 *   --errors-only     print only errors (hide quota warnings)
 *   --dir <path>      validate another content root (e.g. tests/fixtures/content)
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { validateAll, formatIssue, summarize, type ContentInput } from "../src/content/validate.ts";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const errorsOnly = args.includes("--errors-only");
const dirIdx = args.indexOf("--dir");
const root = resolve(dirIdx >= 0 ? args[dirIdx + 1] : "src/content");
const fileArgs = args.filter((a, i) => !a.startsWith("--") && !(dirIdx >= 0 && i === dirIdx + 1));

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJson(p);
    return name.endsWith(".json") ? [p] : [];
  });
}

const paths = fileArgs.length
  ? fileArgs.flatMap((a) => (existsSync(a) && statSync(a).isDirectory() ? listJson(resolve(a)) : [resolve(a)]))
  : [join(root, "wypracowanie.json"), ...listJson(join(root, "modules")), ...listJson(join(root, "exams"))].filter((p) => existsSync(p));

if (paths.length === 0) {
  console.log("Brak plików do sprawdzenia.");
  process.exit(0);
}

const inputs: ContentInput[] = paths.map((p) => {
  const path = relative(process.cwd(), p);
  if (!existsSync(p)) return { path, parseError: "plik nie istnieje" };
  const raw = readFileSync(p, "utf8");
  if (raw.charCodeAt(0) === 0xfeff) return { path, parseError: "plik zaczyna się od BOM – zapisz jako UTF-8 bez BOM" };
  try {
    return { path, data: JSON.parse(raw) };
  } catch (e) {
    return { path, parseError: (e as Error).message };
  }
});

const issues = validateAll(inputs);
const shown = errorsOnly ? issues.filter((i) => i.severity === "error") : issues;
for (const p of inputs) {
  const own = shown.filter((i) => i.file === p.path);
  const s = summarize(issues.filter((i) => i.file === p.path));
  console.log(`\n${p.path}: ${s.errors} błędów, ${s.warnings} ostrzeżeń`);
  // errors first, then warnings
  for (const i of [...own.filter((x) => x.severity === "error"), ...own.filter((x) => x.severity === "warning")]) {
    console.log("  " + formatIssue(i).replace(`${p.path}  `, "").replace(` ${p.path}:`, ":"));
  }
}
const s = summarize(issues);
console.log(`\nRazem: ${inputs.length} plików, ${s.errors} błędów (schemat), ${s.warnings} ostrzeżeń (limity/proporcje).`);
if (s.errors > 0 || (strict && s.warnings > 0)) process.exit(1);
