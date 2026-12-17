// The Flash board shows each card in its original place after it is asked.
import { renderFlashFace } from "../../../shared/flash-face.mjs";
// Every laid card keeps its place through the question and its verdict. A place is the card of every other game, with what the card
// is worth, as the engine reckons it, in its corner where the other games print the card's height; a card already asked lies
// turned in the place it had, so the board keeps its shape.
export function flashBoard({
	t,
	activeQuestion,
	result,
	actions,
	escape: formatHtmlText,
	words,
	word,
	card,
	areaNames,
	button,
	question,
	flashWorth,
	captions = true,
}) {
	const answered = new Set(t.asked);
	if (activeQuestion && !activeQuestion.judged)
		answered.delete(activeQuestion.slotId);
	const slots = t.zones.laid.map((id, index) => {
		const record = card(t.flash.questions[index]);
		if (!record) throw new Error("Flash: no reserved face for " + id);
		const area = areaNames[record.area];
		if (!area) throw new Error("Flash: missing area for " + id);
		const spent = answered.has(id);
		const worth = flashWorth(record);
		const shown = renderFlashFace(record.face, formatHtmlText(worth), "", id);
		const face = spent ? '<span class="cb" aria-hidden="true"></span>' : shown;
		const intent = actions.find(
			(action) => action.type === "choose" && action.id === id,
		);
		const points = word("score.points", { count: worth }, worth);
		const name = captions
			? word("announce.cardCaption", { card: points, caption: area })
			: points;
		return (
			'<li data-card="' +
			formatHtmlText(id) +
			'" data-record-id="' +
			formatHtmlText(record.id) +
			'"' +
			(spent ? " data-answered" : "") +
			">" +
			(intent
				? button(
						intent,
						face,
						"pick",
						'aria-label="' + formatHtmlText(name) + '"',
					)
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
		: activeQuestion
			? t.phase
			: "pick";
	if (!activeQuestion) return { state, html };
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
