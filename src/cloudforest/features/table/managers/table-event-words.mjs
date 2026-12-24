// Accepted verdicts are announced with the same words as the question.
import { writeSpokenWord } from "../../../adapters/script-words.mjs";
import { EVENT_VERDICT } from "../../../consts/game-vocabulary.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { resolveVerdictWord } from "../engine/verdict-words.mjs";

export const onTableEvent = (event, tablePosition) => {
	if (event.type === EVENT_VERDICT)
		for (const row of event.seatOutcomes) {
			const key = resolveVerdictWord(row.outcome, tablePosition.question.mode);
			writeSpokenWord(formatWord(key));
		}
};
