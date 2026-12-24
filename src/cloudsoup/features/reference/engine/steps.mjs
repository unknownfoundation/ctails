// Previous and Next follow the order of the area index.
import { VIEW_AREA, VIEW_CARD } from "../../../consts/views.mjs";

// areas: the adapted areas, in the index's order, each with its services in the page's order
const listOrderedReferencePages = (areas) => {
	const views = [];
	for (const area of areas) {
		views.push(Object.freeze({ kind: VIEW_AREA, area }));
		for (const card of area.services)
			views.push(Object.freeze({ kind: VIEW_CARD, area, card }));
	}
	return Object.freeze(views);
};

// whether a view is the one a key names: { kind, id }, the id an area's or a card's
const isViewOf = (view, { kind, id }) => {
	if (view.kind !== kind) return false;
	return (kind === VIEW_AREA ? view.area.id : view.card.id) === id;
};

// Service reading order passes through consecutive cards without stopping on an overview.
const resolveAdjacentCards = (views, key) => {
	const cards = views.filter((view) => view.kind === VIEW_CARD);
	const cardIndex = cards.findIndex((view) => isViewOf(view, key));
	return Object.freeze({
		previous: cards[cardIndex - 1] ?? null,
		next: cards[cardIndex + 1] ?? null,
	});
};

export { listOrderedReferencePages, resolveAdjacentCards };
