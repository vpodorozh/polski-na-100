import { generatePlan, type PlanItem, type PlanWeek } from "../plan/generatePlan";
import type { ProgressV1 } from "../engine/progress";
import { moduleProgress } from "../engine/session";
import { countWords } from "../engine/words";
import { content } from "../content/index";
import { MODULE_SPEC_BY_ID } from "../content/specs";
import { FORMS } from "../content/labels";
import { t } from "../i18n/pl";

export function moduleDoneShare(moduleId: string, p: ProgressV1): number {
  const mp = moduleProgress(content.pool.filter((x) => x.moduleId === moduleId), p.items);
  return mp.total ? mp.seen / mp.total : 0;
}

export function planFor(p: ProgressV1): PlanWeek[] {
  if (p.planRebuiltOn) {
    const skipModules = Object.keys(MODULE_SPEC_BY_ID).filter((m) => moduleDoneShare(m, p) >= 0.9);
    const skipExams = p.exams.filter((e) => e.finishedAt).map((e) => e.examId);
    return generatePlan({ start: p.planRebuiltOn, skipModules, skipExams });
  }
  return generatePlan({ start: p.startedOn });
}

export function moduleTitle(id: string): string {
  return content.moduleById[id]?.title ?? MODULE_SPEC_BY_ID[id]?.title ?? id;
}

export function itemLabel(it: PlanItem): string {
  switch (it.kind) {
    case "module": return t.plan.item.module(moduleTitle(it.moduleId!), it.part ?? 1, it.parts ?? 1);
    case "essay-plan": return t.plan.item.essayPlan(FORMS[it.essayForm!]);
    case "essay": return t.plan.item.essay(FORMS[it.essayForm!]);
    case "exam": return t.plan.item.exam(content.examById[it.examId!]?.title ?? `Egzamin próbny nr ${it.examId!.slice(-1)}`);
    case "review": return t.plan.item.review;
    case "holiday": return t.plan.item.holiday;
    case "final": return t.plan.item.final;
  }
}

export function itemLink(it: PlanItem): string | undefined {
  switch (it.kind) {
    case "module": return `/modul/${it.moduleId}`;
    case "essay-plan": case "essay": return `/wypracowanie?tab=tematy&forma=${it.essayForm}`;
    case "exam": return `/egzamin/${it.examId}`;
    case "review": case "holiday": return "/powtorki";
    default: return undefined;
  }
}

/** Automatic tick from real progress (manual ticks are in progress.planTicks). */
export function autoTicked(it: PlanItem, week: PlanWeek, p: ProgressV1): boolean {
  const inWeek = (iso: string) => { const d = iso.slice(0, 10); return d >= week.start && d <= week.end; };
  switch (it.kind) {
    case "module": return content.moduleById[it.moduleId!] ? moduleDoneShare(it.moduleId!, p) >= (it.part ?? 1) / (it.parts ?? 1) - 1e-9 : false;
    case "essay-plan": return p.essays.some((e) => inWeek(e.updatedAt) && e.plan != null);
    case "essay": return p.essays.some((e) => inWeek(e.updatedAt) && (countWords(e.text) >= 200 || !!e.scores));
    case "exam": return p.exams.some((e) => e.examId === it.examId && !!e.finishedAt);
    case "review": return p.studyDays.filter((d) => d >= week.start && d <= week.end).length >= 4;
    case "holiday": return p.studyDays.filter((d) => d >= week.start && d <= week.end).length >= 2;
    default: return false;
  }
}

export function isTicked(it: PlanItem, week: PlanWeek, p: ProgressV1): boolean {
  return p.planTicks.includes(it.id) || autoTicked(it, week, p);
}
