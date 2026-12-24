import {
	CREATURE_SELECTOR,
	HAND,
	TABLE_CENTRE,
	TABLE_OWL_GROUP,
	HAND_SCROLL_ATTRIBUTE,
	CREATURE_SELECTOR_PREFIX,
} from "../consts/table-markup.mjs";
import {
	CREATURE_HEDGEHOG,
	CREATURE_MUSHROOM,
	CREATURE_OWL,
} from "../../../consts/game-vocabulary.mjs";

const LAYOUT_PROPERTY_PREFIX = "--";
const PLATE_BOX = "plate";
const PX = "px";
const TENTHS = 10;

export const calculateRoundedLayoutLength = (value) =>
	Math.round(value * TENTHS) / TENTHS;
export const formatPixels = (value) => calculateRoundedLayoutLength(value) + PX;

function paintLayoutLengths(element, lengths) {
	for (const [name, value] of Object.entries(lengths))
		element.style.setProperty(
			LAYOUT_PROPERTY_PREFIX + name,
			formatPixels(value),
		);
}

function paintLayoutBox(element, name, rect) {
	paintLayoutLengths(element, {
		[name + "-x"]: rect.x,
		[name + "-y"]: rect.y,
		[name + "-width"]: rect.width,
		[name + "-height"]: rect.height,
	});
}

export function paintClearedTableLayout({
	table,
	seats,
	findElement,
	selectElements,
}) {
	for (const element of [
		table,
		...seats,
		findElement(TABLE_CENTRE, table),
		findElement(TABLE_OWL_GROUP, table),
		...selectElements(CREATURE_SELECTOR, table),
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
	for (const element of selectElements(CREATURE_SELECTOR, table))
		element.removeAttribute("data-left-out");
}

export function paintHandScroll(hand, scrolls) {
	hand.toggleAttribute(HAND_SCROLL_ATTRIBUTE, scrolls);
	// A scrolling hand is a region that keyboard focus can reach before its cards.
	hand.tabIndex = scrolls ? 0 : -1;
}

export function paintSeatPlacement(element, seat, findElement) {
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
}

export function paintCentrePlacement(
	{ table, findElement },
	{ centre, board, labelHeight, boardWidth },
) {
	const element = findElement(TABLE_CENTRE, table);
	if (centre) {
		paintLayoutBox(element, "deck", centre.deck);
		paintLayoutBox(element, "lantern", centre.lantern);
		paintLayoutBox(element, "pile", centre.pile);
		paintLayoutLengths(element, { "label-height": labelHeight });
	}
	if (board) {
		paintLayoutBox(element, "board", board);
		paintLayoutLengths(element, {
			"board-gap": board.gap,
			"board-width": boardWidth,
		});
		paintFlashColumns(table, board.columns);
	}
}

export function paintCreaturePlacement(table, findElement, creatures) {
	for (const name of [CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM]) {
		const element = findElement(CREATURE_SELECTOR_PREFIX + name, table);
		const rect = creatures[name];
		const group = element.closest(TABLE_OWL_GROUP);
		element.toggleAttribute("data-left-out", !rect);
		if (rect)
			paintLayoutLengths(group ?? element, {
				"critter-x": rect.x,
				"critter-y": rect.y,
				"critter-width": rect.width,
			});
	}
}

export function paintHandPoses(hands, seats) {
	hands.forEach((hand, index) => {
		hand.forEach((listItem, i) => {
			const pose = seats[index].row.poses[i];
			listItem.style.setProperty("--hand-turn", pose.rotate + "deg");
			paintLayoutLengths(listItem, {
				"hand-shift": pose.dx,
				"hand-drop": pose.dy,
			});
		});
	});
}

export const paintHandWidth = (table, width) =>
	paintLayoutLengths(table, { "table-hand-width": width });

export const paintTitleBottom = (table, bottom) =>
	paintLayoutLengths(table, { "table-title-bottom": bottom });

function paintFlashColumns(table, columns) {
	table.style.setProperty("--flash-columns", columns);
}

export function paintFlashSpacing(table, columns, gap) {
	paintFlashColumns(table, columns);
	paintLayoutLengths(table, { "flash-gap": gap });
}
