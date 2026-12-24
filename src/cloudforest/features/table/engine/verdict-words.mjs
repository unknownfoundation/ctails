// A verdict takes its word from the answer mode.
import {
	ANSWER_MODE_ALOUD,
	VERDICT_LATE,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";

export const resolveVerdictWord = (outcome, answerMode) => {
	if (outcome === VERDICT_LATE) return "verdict.noAnswer";
	if (outcome === VERDICT_WRONG && answerMode === ANSWER_MODE_ALOUD)
		return "verdict.missed";
	return `verdict.${outcome}`;
};
