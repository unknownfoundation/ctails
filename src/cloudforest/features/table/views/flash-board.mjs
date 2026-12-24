// The Flash board shows each card in its original place after it is asked.

import { PICK_CLASS } from "../consts/table-markup.mjs";

export const renderFlashBoard = ({
	slots,
	state,
	showQuestion,
	effect,
	escape: formatHtmlText,
	words,
	button,
	question,
	captions,
}) => {
	const cards = slots.map(({ id, record, name, spent, intent }) => {
		const face = spent
			? '<span class="card-back" aria-hidden="true"></span>'
			: record.flashFace;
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
						className: PICK_CLASS,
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
};
