import {
	CRITTER_HEDGEHOG,
	CRITTER_MUSHROOM,
	CRITTER_OWL,
} from "../../../consts/game-vocabulary.mjs";
import {
	CRITTER_SELECTOR,
	CRITTER_SELECTOR_PREFIX,
	HAND,
	HAND_SCROLL_ATTRIBUTE,
	TABLE_CENTRE,
	TABLE_OWL_GROUP,
} from "../consts/table-markup.mjs";

const LAYOUT_PROPERTY_PREFIX = "--";

const PLATE_BOX = "plate";

const PX = "px";

const TENTHS = 10;

export const paintLayoutLengths = (element, lengths) => {
	for (const [name, value] of Object.entries(lengths))
		element.style.setProperty(
			LAYOUT_PROPERTY_PREFIX + name,
			Math.round(value * TENTHS) / TENTHS + PX,
		);
};

const paintLayoutBox = (element, name, rect) => {
	paintLayoutLengths(element, {
		[`${name}-x`]: rect.x,
		[`${name}-y`]: rect.y,
		[`${name}-width`]: rect.width,
		[`${name}-height`]: rect.height,
	});
};

export const paintClearedTableLayout = ({
	table,
	seats,
	findElement,
	selectElements,
}) => {
	for (const element of [
		table,
		...seats,
		findElement(TABLE_CENTRE, table),
		findElement(TABLE_OWL_GROUP, table),
		...selectElements(CRITTER_SELECTOR, table),
	]) {
		for (const name of [...element.style])
			if (name.startsWith(LAYOUT_PROPERTY_PREFIX))
				element.style.removeProperty(name);
	}
	for (const element of seats) {
		element.removeAttribute("data-place");
		const hand = findElement(HAND, element);
		hand.removeAttribute(HAND_SCROLL_ATTRIBUTE);
		hand.tabIndex = 0;
	}
	for (const element of selectElements(CRITTER_SELECTOR, table))
		element.removeAttribute("data-left-out");
};

export const paintHandScroll = (hand, scrolls) => {
	hand.toggleAttribute(HAND_SCROLL_ATTRIBUTE, scrolls);
	// A scrolling hand is a region that keyboard focus can reach before its cards.
	hand.tabIndex = scrolls ? 0 : -1;
};

export const paintSeatPlacement = (element, seat, findElement) => {
	element.dataset.place = seat.at;
	paintLayoutBox(element, PLATE_BOX, seat.plate);
	if (!seat.row) return;
	const { x, y, width, cardWidth, step, exposedWidth, isScrolling } = seat.row;
	paintLayoutLengths(element, {
		"row-x": x,
		"row-y": y,
		"row-width": width,
		"row-step": step,
		"hand-card-width": cardWidth,
		"hand-exposed-width": exposedWidth,
	});
	paintHandScroll(findElement(HAND, element), isScrolling);
};

export const paintCentrePlacement = (
	{ table, findElement },
	{ centre, board, labelHeight },
) => {
	const element = findElement(TABLE_CENTRE, table);
	if (centre) {
		paintLayoutBox(element, "deck", centre.deck);
		paintLayoutBox(element, "lantern", centre.lantern);
		paintLayoutBox(element, "pile", centre.pile);
		paintLayoutLengths(element, { "label-height": labelHeight });
	}
	if (board) {
		paintLayoutBox(element, "board", board);
		paintLayoutLengths(element, { "board-gap": board.gap });
	}
};

export const paintCritterPlacement = (table, findElement, critters) => {
	for (const name of [CRITTER_OWL, CRITTER_HEDGEHOG, CRITTER_MUSHROOM]) {
		const element = findElement(CRITTER_SELECTOR_PREFIX + name, table);
		const rect = critters[name];
		const group = element.closest(TABLE_OWL_GROUP);
		element.toggleAttribute("data-left-out", !rect);
		if (rect)
			paintLayoutLengths(group ?? element, {
				"critter-x": rect.x,
				"critter-y": rect.y,
				"critter-width": rect.width,
			});
	}
};

export const paintHandPoses = (hands, seats) => {
	hands.forEach((hand, index) => {
		hand.forEach((listItem, i) => {
			const pose = seats[index].row.poses[i];
			listItem.style.setProperty("--hand-turn", `${pose.rotate}deg`);
			paintLayoutLengths(listItem, {
				"hand-shift": pose.dx,
				"hand-drop": pose.dy,
			});
		});
	});
};

export const paintHandWidth = (table, width) =>
	paintLayoutLengths(table, { "table-hand-width": width });

export const paintTitleBottom = (table, bottom) =>
	paintLayoutLengths(table, { "table-title-bottom": bottom });
