import type { SubExercise } from "../content/schema";
import type { AnyAnswer, GradeResult } from "../engine/grade";
import { SingleChoiceEx, MultipleChoiceEx } from "./Choice";
import { TrueFalseEx } from "./TrueFalse";
import { MatchingEx } from "./Matching";
import { FillBlankEx, InlineChoiceEx } from "./Gaps";
import { OrderingEx } from "./Ordering";
import { FindErrorEx, InsertPunctuationEx } from "./Tokens";
import { SentenceAnalysisEx } from "./SentenceAnalysis";
import { OpenAnswerEx } from "./OpenAnswer";

/** Renders the interactive body of any non-reading, non-flashcard exercise. */
export function ExerciseBody({ ex, value, onChange, result, exam }: {
  ex: SubExercise; value: AnyAnswer | undefined; onChange: (a: AnyAnswer) => void; result?: GradeResult; exam?: boolean;
}) {
  const p = { value: value as never, onChange: onChange as never, result, exam };
  switch (ex.type) {
    case "single_choice": return <SingleChoiceEx ex={ex} {...p} />;
    case "multiple_choice": return <MultipleChoiceEx ex={ex} {...p} />;
    case "true_false": return <TrueFalseEx ex={ex} {...p} />;
    case "matching": return <MatchingEx ex={ex} {...p} />;
    case "fill_blank": return <FillBlankEx ex={ex} {...p} />;
    case "inline_choice": return <InlineChoiceEx ex={ex} {...p} />;
    case "ordering": return <OrderingEx ex={ex} {...p} />;
    case "find_error": return <FindErrorEx ex={ex} {...p} />;
    case "insert_punctuation": return <InsertPunctuationEx ex={ex} {...p} />;
    case "sentence_analysis": return <SentenceAnalysisEx ex={ex} {...p} />;
    case "open_answer": return <OpenAnswerEx ex={ex} {...p} />;
  }
}
