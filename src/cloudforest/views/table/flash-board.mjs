// Every laid card keeps its place through the question and its verdict. A place is the card of every other game, with what the card
// is worth, as the engine reckons it, in its corner where the other games print the card's height; a card already asked lies
// turned in the place it had, so the board keeps its shape.
export function flashBoard({
	t,
	q,
	result,
	actions,
	escape: escapeHtml,
	words,
	word,
	card,
	areaNames,
	button,
	question,
	pointsForFlash,
	captions = true,
}) {
	const CORNER_RANK = /<b class="rk"[^>]*>[^<]*<\/b>/;
	const answered = new Set(t.asked);
	if (q && !q.judged) answered.delete(q.slotId);
	const slots = t.zones.laid.map((id, index) => {
		const record = card(t.flash.questions[index]);
		if (!record) throw new Error("Flash: no reserved face for " + id);
		const area = areaNames[record.area];
		if (!area) throw new Error("Flash: missing area for " + id);
		if (!CORNER_RANK.test(record.face))
			throw new Error("Flash: no corner in the face of " + id);
		const spent = answered.has(id);
		const worth = pointsForFlash(record, t.rules.game);
		const turned = '<span class="cb" aria-hidden="true"></span>';
		const face = spent
			? turned
			: record.face
					.replace(/ data-id="[^"]*"/, "")
					.replace(
						CORNER_RANK,
						'<b class="rk worth">' + escapeHtml(worth) + "</b>",
					);
		const intent = actions.find(
			(action) => action.type === "choose" && action.id === id,
		);
		const points = word("score.points", { count: worth }, worth);
		const name = captions
			? word("announce.cardCaption", { card: points, caption: area })
			: points;
		return (
			'<li data-card="' +
			escapeHtml(id) +
			'" data-record-id="' +
			escapeHtml(record.id) +
			'"' +
			(spent ? " data-answered" : "") +
			">" +
			(intent
				? button(intent, face, "pick", 'aria-label="' + escapeHtml(name) + '"')
				: face) +
			"</li>"
		);
	});
	const html =
		'<ul class="flash-board"' +
		(captions ? "" : " data-points-only") +
		' data-field="cloudforest/deck/cards.json">' +
		slots.join("") +
		"</ul>";
	const state = result
		? result.outcome === "late"
			? "late"
			: "marked"
		: q
			? t.phase
			: "pick";
	if (!q) return { state, html };
	const effect = result
		? '<p class="effect">' +
			words(
				"score.points",
				{ count: result.delta > 0 ? "+" + result.delta : result.delta },
				Math.abs(result.delta),
			) +
			"</p>"
		: "";
	return { state, html, question: question({ effect }) };
}
