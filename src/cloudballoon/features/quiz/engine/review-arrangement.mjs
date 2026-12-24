import { selectCorrectChoices } from "./answer-choices.mjs";

export function resolveReviewLength(requested, { fallback, minimum, maximum }) {
	return Number.isInteger(requested) &&
		requested >= minimum &&
		requested <= maximum
		? requested
		: fallback;
}

export function findReviewQuestion(questions, { example, state }) {
	if (example) {
		const question = questions.find((candidate) => candidate.id === example.id);
		if (!question) throw new Error(`Review question missing: ${example.id}`);
		return question;
	}
	if (state !== "wrong140") return null;
	return (
		[...questions].sort(
			(first, second) =>
				calculateLongestWrongStatementLength(second) -
				calculateLongestWrongStatementLength(first),
		)[0] ?? null
	);
}
function calculateLongestWrongStatementLength(question) {
	return Math.max(
		0,
		...question.choices
			.filter((choice) => !choice.is_right)
			.map((choice) => choice.statement?.text?.length ?? 0),
	);
}
export function findLongestWrongChoice(question) {
	return question.choices.find(
		(choice) =>
			!choice.is_right &&
			(choice.statement?.text?.length ?? 0) ===
				calculateLongestWrongStatementLength(question),
	);
}

export function buildReviewQuestionOrder({
	candidates,
	special,
	length,
	position,
}) {
	const roundLength = Math.min(candidates.length, length);
	const roundPosition = Math.min(roundLength, Math.max(1, position));
	const singles = candidates.filter(
		(question) =>
			question !== special && selectCorrectChoices(question).length === 1,
	);
	const questions = [
		...singles,
		...candidates.filter(
			(question) => question !== special && !singles.includes(question),
		),
	].slice(0, special ? roundLength - 1 : roundLength);
	if (special) questions.splice(roundPosition - 1, 0, special);
	return { questions, length: roundLength, position: roundPosition };
}
