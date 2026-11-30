import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { ContentInput } from "../src/content/validate";

export function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJson(p);
    return name.endsWith(".json") ? [p] : [];
  });
}

export function loadInputs(dir: string): ContentInput[] {
  return listJson(dir).map((p) => {
    const path = relative(process.cwd(), p);
    try {
      return { path, data: JSON.parse(readFileSync(p, "utf8")) };
    } catch (e) {
      return { path, parseError: (e as Error).message };
    }
  });
}

export function readJson<T = unknown>(p: string): T {
  return JSON.parse(readFileSync(p, "utf8")) as T;
}
