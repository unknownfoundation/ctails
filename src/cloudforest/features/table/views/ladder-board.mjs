// The rung belongs to the seat plate. The shared question window reads this verdict.
export function renderLadderBoard({ t, activeQuestion, result, question }) {
	const state = result
		? result.outcome === "late"
			? "late"
			: result.delta > 0
				? "up"
				: result.delta < 0
					? "down"
					: "stay"
		: t.phase;
	return { state, html: "", ...(activeQuestion && { question: question() }) };
}
