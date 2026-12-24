// A Collect question names the visible service and how hard it asks.
export function renderCollectBoard({
	state,
	difficulty,
	service,
	words,
	question,
}) {
	const header =
		'<p class="collect-question-source">' +
		words("collect.visibleSource", { difficulty, service }) +
		"</p>";
	return { state, html: "", question: question({ header }) };
}
