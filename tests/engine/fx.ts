import type { Exercise, ExamFile, ModuleFile } from "../../src/content/schema";
import { readJson } from "../helpers";

export const mod = readJson<ModuleFile>("tests/fixtures/content/modules/fixture-modul.json");
export const exam = readJson<ExamFile>("tests/fixtures/content/exams/egzamin-testowy.json");
export function ex<T extends Exercise["type"]>(type: T): Extract<Exercise, { type: T }> {
  const e = mod.exercises.find((x) => x.type === type);
  if (!e) throw new Error(type);
  return e as Extract<Exercise, { type: T }>;
}
