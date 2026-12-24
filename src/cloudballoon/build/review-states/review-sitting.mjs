// Static report examples use the same transitions as a player.
import {
	buildSittingReport,
	selectCorrectChoices,
	buildSittingOpening,
	applySittingInput,
} from "../../features/quiz/quiz.mjs";

export const buildReviewSittingReport = ({
	questions,
	scope,
	rules,
	misses,
}) => {
	const choiceOrders = Object.fromEntries(
		questions.map((question) => [
			question.id,
			question.choices.map((choice) => choice.id),
		]),
	);
	let { state } = buildSittingOpening({
		questions,
		scope,
		sittingId: "reading",
		rules,
		signalAt: () => undefined,
		at: 0,
		choiceOrders,
	});
	for (const [index, question] of questions.entries()) {
		const tag = {
			id: question.id,
			sittingId: state.sittingId,
			round: state.round,
			at: 0,
		};
		const picks = selectCorrectChoices(question);
		if (misses.includes(index))
			picks[0] = question.choices.find((choice) => !choice.is_right);
		for (const choice of picks)
			state = applySittingInput(state, {
				...tag,
				type: "pick",
				choice: choice.id,
			}).state;
		if (picks.length > 1)
			state = applySittingInput(state, { ...tag, type: "confirm" }).state;
		state = applySittingInput(state, { ...tag, type: "next" }).state;
	}
	return buildSittingReport(state);
};
