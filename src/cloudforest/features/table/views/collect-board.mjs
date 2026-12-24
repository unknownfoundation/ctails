// A Collect question names the visible service and how hard it asks.
export const renderCollectBoard = ({
	state,
	difficulty,
	service,
	words,
	question,
}) => {
	const header =
		'<p class="collect-question-source">' +
		(service.trim()
			? words("collect.visibleSource", { difficulty, service })
			: difficulty) +
		"</p>";
	return { state, html: "", question: question({ header }) };
};
