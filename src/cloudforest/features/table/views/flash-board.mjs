// The Flash board shows each card in its original place after it is asked.
import { renderFlashFace } from "../../../shared/flash-face.mjs";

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
		const shown = renderFlashFace({
			face: record.face,
			worth: formatHtmlText(worth),
			attributes: "",
			requiredCornerId: id,
		});
		const face = spent
			? '<span class="card-back" aria-hidden="true"></span>'
			: shown;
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
				? button({
						action: intent,
						label: face,
						className: "pick",
						attributes: `aria-label="${formatHtmlText(name)}"`,
					})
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
