import type { EssayScores, EssayTopic } from "../content/schema";
import { CRITERIA, LANGUAGE_RANGES } from "../content/criteria";
import { applyEssayRules, languagePoints, spellingPoints, punctuationPoints, type LanguageRange } from "../engine/examScore";
import { countWords } from "../engine/words";
import { renderInline } from "../ui/RichText";
import { t } from "../i18n/pl";

/** Raw self-assessment, stored as numbers (EssayDraft.scores / ExamAttempt.essay.scores). */
export type Assessment = Record<string, number>;

const RANGE_KEYS: LanguageRange[] = ["szeroki", "zadowalajacy", "waski"];

export function assessmentScores(topic: EssayTopic, a: Assessment): EssayScores {
  const reqs = topic.requirements.length;
  const ticked = topic.requirements.filter((_, i) => a[`req${i}`] === 1).length;
  const missing = reqs - ticked;
  const fromRequirements = missing === 0 ? 2 : missing === 1 ? 1 : 0;
  // the level chosen by hand (e.g. 0 for a wrong form, 1 for off-topic passages) can only lower the score
  const manual = typeof a.realizacjaTematu === "number" ? a.realizacjaTematu : 2;
  return {
    realizacjaTematu: Math.min(fromRequirements, manual),
    elementy: a.elementy ?? 0,
    kompetencjeLiterackie: a.kompetencjeLiterackie ?? 0,
    kompozycja: a.kompozycja ?? 0,
    styl: a.styl ?? 0,
    jezyk: languagePoints(RANGE_KEYS[a.langRange ?? 1] ?? "zadowalajacy", a.langErrors ?? 0),
    ortografia: spellingPoints(a.spellErrors ?? 0),
    interpunkcja: punctuationPoints(a.punctErrors ?? 0),
  };
}

export function assessmentTotal(topic: EssayTopic, text: string, a: Assessment) {
  return applyEssayRules(assessmentScores(topic, a), { words: countWords(text), missingSetBook: a.hasSetBook === 0 });
}

export function SelfAssessment({ topic, text, value, onChange }: { topic: EssayTopic; text: string; value: Assessment; onChange: (a: Assessment) => void }) {
  const set = (k: string, v: number) => onChange({ ...value, [k]: v });
  const res = assessmentTotal(topic, text, value);
  const story = topic.form === "opowiadanie";
  return (
    <div className="assess">
      <p className="lead">{t.essay.assessIntro}</p>
      <label className="check strong"><input type="checkbox" checked={value.hasSetBook !== 0} onChange={(e) => set("hasSetBook", e.target.checked ? 1 : 0)} /> {t.essay.hasSetBook}</label>
      {CRITERIA.map((c) => {
        const pts = res.scores[c.key];
        return (
          <fieldset key={c.key} className="card card--tight criterion">
            <legend><span className="criterion__no">{c.no}.</span> {c.title} <span className="num criterion__pts">{pts}/{c.max}</span></legend>
            <p className="muted small">{c.summary}</p>
            {c.key === "realizacjaTematu" && (
              <div>
                <p className="small"><strong>{t.essay.requirementsCheck}:</strong></p>
                {topic.requirements.map((r, i) => (
                  <label key={i} className="check"><input type="checkbox" checked={value[`req${i}`] === 1} onChange={(e) => set(`req${i}`, e.target.checked ? 1 : 0)} /> <span>{renderInline(r)}</span></label>
                ))}
                <p className="muted small">{t.essay.requirementsHelp}</p>
              </div>
            )}
            {(story && c.levelsStory ? c.levelsStory : c.levels).map((l) => (
              <label key={l.points} className="check">
                <input type="radio" name={`c-${c.key}`}
                  checked={c.key === "realizacjaTematu" ? pts === l.points : (value[c.key] ?? -1) === l.points}
                  onChange={() => (c.key === "realizacjaTematu" && l.points === 2
                    ? onChange({ ...value, realizacjaTematu: 2, ...Object.fromEntries(topic.requirements.map((_, i) => [`req${i}`, 1])) })
                    : set(c.key, l.points))} />
                <span><strong className="num">{l.points}</strong> – {l.text}</span>
              </label>
            ))}
            {c.key === "jezyk" && (
              <div className="row-wrap">
                <label className="field">{t.essay.langRange}
                  <select value={value.langRange ?? 1} onChange={(e) => set("langRange", Number(e.target.value))}>
                    {LANGUAGE_RANGES.map((r, i) => <option key={r.key} value={i}>{r.label}</option>)}
                  </select>
                </label>
                <label className="field">{t.essay.langErrors}
                  <input type="number" min={0} className="input-num" value={value.langErrors ?? 0} onChange={(e) => set("langErrors", Math.max(0, Number(e.target.value) || 0))} />
                </label>
              </div>
            )}
            {c.key === "ortografia" && (
              <label className="field">{t.essay.spellErrors}
                <input type="number" min={0} className="input-num" value={value.spellErrors ?? 0} onChange={(e) => set("spellErrors", Math.max(0, Number(e.target.value) || 0))} />
              </label>
            )}
            {c.key === "interpunkcja" && (
              <label className="field">{t.essay.punctErrors}
                <input type="number" min={0} className="input-num" value={value.punctErrors ?? 0} onChange={(e) => set("punctErrors", Math.max(0, Number(e.target.value) || 0))} />
              </label>
            )}
          </fieldset>
        );
      })}
      <div className="card total" role="status" aria-live="polite">
        <p className="big num">{t.essay.total}: {res.total}/20</p>
        {res.notes.map((n, i) => <p key={i} className="warn">{n}</p>)}
      </div>
    </div>
  );
}
