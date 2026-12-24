import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

// Follow the direction with the destination's area or group when it changes.
function renderStepLabel({
	view,
	page,
	word,
	markup: { renderField, renderLabelledWord, groupById },
}) {
	const isOtherArea = view.area.id !== page.area.id;
	if (!isOtherArea && view.card.group === page.card.group)
		return renderLabelledWord(word);
	const place = isOtherArea
		? view.area.name
		: groupById.get(view.card.group).name;
	return renderLabelledWord("steps.context", {
		fill: { step: renderLabelledWord(word), place: renderField(place) },
		sources: { step: { label: word }, place: { field: place.ref } },
	});
}

// Previous and Next: two quiet links to the views before and after this one in the site's order, each naming it;
// the first view has no Previous and the last no Next
export function renderCardNavigationBar(page, presentation) {
	const {
		buildRelativeAddress,
		buildCardPagePath,
		renderField,
		renderWord,
		drawing,
	} = presentation;
	const { at: pagePath, steps } = page;
	const renderStepLink = (view, { id, word, before = "", after = "" }) =>
		view
			? `<a class="action-button quiet-button step" id="${id}" href="${formatHtmlText(buildRelativeAddress(pagePath, buildCardPagePath(view.area.id, view.card.id)))}"><span><span class="step-label">${before}${renderStepLabel({ view, page, word, markup: presentation })}${after}</span> <span class="step-name">${renderField(view.card.shortName)}</span></span></a>`
			: "";
	return `<nav class="soup-bar" id="bar" aria-label="${renderWord("steps.navigation")}" hidden>
${renderStepLink(steps.previous, { id: "prev", word: "steps.previous", before: drawing("arrow-previous") })}
${renderStepLink(steps.next, { id: "next", word: "steps.next", after: drawing("arrow-next") })}
</nav>`;
}
