// A retry replaces the latest result of each answered question before the sitting is tallied.
export const buildSittingReport = (state) => {
	const missed = [],
		timed = [];
	let right = 0;
	for (const question of state.questions) {
		const result = Object.hasOwn(state.results, question.id)
			? state.results[question.id]
			: undefined;
		const correct = result?.outcome === "right";
		if (correct) right++;
		else if (result) {
			missed.push({ id: question.id, ...result });
			if (result.outcome === "late") timed.push(question.id);
		}
	}
	const total = state.questions.length;
	return {
		right,
		questionCount: total,
		missed,
		timed,
		height: state.height,
		summit: right === total,
	};
};
