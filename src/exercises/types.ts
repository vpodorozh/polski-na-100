import type { GradeResult } from "../engine/grade";

export interface ExProps<E, A> {
  ex: E;
  value: A | undefined;
  onChange: (a: A) => void;
  /** set after checking: show per-item marking, inputs locked */
  result?: GradeResult;
  /** exam mode: no self-check flow inside components */
  exam?: boolean;
}

export const mark = (ok: boolean | undefined) => (ok === undefined ? "" : ok ? " is-ok" : " is-bad");
