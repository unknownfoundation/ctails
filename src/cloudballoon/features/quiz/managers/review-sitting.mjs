// Static report examples use the same transitions as a player.
import { selectCorrectChoices } from "../../../engine/answer-choices.mjs";
import { report } from "../../../engine/sitting-report.mjs";
import { start, step } from "../../../engine/sitting.mjs";

export function playReviewSitting(questions, scope, rules, misses) {
	const choiceOrders = Object.fromEntries(
		questions.map((q) => [q.id, q.choices.map((c) => c.id)]),
	);
	let { state } = start({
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
			picks[0] = question.choices.find((c) => !c.is_right);
		for (const choice of picks)
			state = step(state, { ...tag, type: "pick", choice: choice.id }).state;
		if (picks.length > 1)
			state = step(state, { ...tag, type: "confirm" }).state;
		state = step(state, { ...tag, type: "next" }).state;
	}
	return report(state);
}
