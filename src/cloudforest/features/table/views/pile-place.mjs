import {
	CARD,
	PILE,
	SUITS_BUTTON,
	TOP_CARD,
	SUIT_HEADING,
} from "../consts/table-markup.mjs";

export const paintPileFaces = ({
	presentation: { table, findElement, selectElements, buildTableElement },
	ids,
	topId,
	paintFace,
}) => {
	const pile = findElement(PILE, table);
	const top = findElement(TOP_CARD, pile);
	for (const layer of selectElements(".pile-layer", pile)) layer.remove();
	for (const id of ids) {
		const layer = id === topId ? top : buildTableElement("span", "pile-layer");
		if (layer !== top) {
			layer.setAttribute("aria-hidden", "true");
			top.before(layer);
		}
		layer.dataset.card = id;
		paintFace(layer, id);
	}
	if (topId) {
		pile.setAttribute("role", "img");
		pile.setAttribute(
			"aria-label",
			top.querySelector(CARD).getAttribute("aria-label") ?? top.textContent,
		);
	} else {
		top.replaceChildren();
		delete top.dataset.card;
		pile.removeAttribute("role");
		pile.removeAttribute("aria-label");
	}
};

export const paintSuitHeading = (table, findElement, heading) => {
	findElement(SUIT_HEADING, table).textContent = heading;
};

export const paintSuitControls = (table, selectElements, suits) => {
	for (const button of selectElements(SUITS_BUTTON, table)) {
		button.disabled = !suits.includes(button.dataset.suit);
	}
};
