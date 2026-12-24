import { ANSWERS_PICK } from "../../../consts/game-vocabulary.mjs";
export function isActiveQuestionValid(
	tablePosition,
	activeQuestion,
	{ requireCard, isUniqueList },
) {
	return (
		activeQuestion.mode === tablePosition.way &&
		typeof activeQuestion.revealed === "boolean" &&
		typeof activeQuestion.judged === "boolean" &&
		(activeQuestion.revealed
			? tablePosition.answerLeftMs === null
			: tablePosition.answerLeftMs > 0) &&
		!(
			activeQuestion.mode === ANSWERS_PICK &&
			activeQuestion.revealed &&
			!activeQuestion.judged
		) &&
		isUniqueList(activeQuestion.choices) &&
		isUniqueList(activeQuestion.picks) &&
		activeQuestion.picks.length <= activeQuestion.required &&
		activeQuestion.picks.every((pick) =>
			activeQuestion.choices.includes(pick),
		) &&
		(!activeQuestion.judged ||
			JSON.stringify(activeQuestion.picks) ===
				JSON.stringify(tablePosition.results.at(-1)?.picks)) &&
		activeQuestion.required === requireCard(activeQuestion.id).right.length
	);
}
