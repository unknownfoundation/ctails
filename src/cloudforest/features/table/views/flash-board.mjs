// The Flash board shows each card in its original place after it is asked.
import { renderFlashFace } from "../../../shared/flash-face.mjs";
// Every laid card keeps its place through the question and its verdict. A place is the card of every other game, with what the card
// is worth, as the engine reckons it, in its corner where the other games print the card's height; a card already asked lies
// turned in the place it had, so the board keeps its shape.
export function renderFlashBoard({
	slots,
	state,
	showQuestion,
	effect,
	escape: formatHtmlText,
	words,
	formatWord,
	button,
	question,
	captions,
}) {
	const cards = slots.map(({ id, record, area, spent, worth, intent }) => {
		const shown = renderFlashFace(record.face, formatHtmlText(worth), "", id);
		const face = spent ? '<span class="cb" aria-hidden="true"></span>' : shown;
		const points = formatWord("score.points", { count: worth }, worth);
		const name = captions
			? formatWord("announce.cardCaption", { card: points, caption: area })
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
		cards.join("") +
		"</ul>";
	if (!showQuestion) return { state, html };
	const effectMarkup = effect
		? '<p class="effect">' +
			words("score.points", { count: effect.count }, effect.magnitude) +
			"</p>"
		: "";
	return { state, html, question: question({ effect: effectMarkup }) };
}
