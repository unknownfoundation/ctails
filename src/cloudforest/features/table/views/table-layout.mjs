import {
	CRITTER,
	HAND,
	TABLE_CENTRE,
	TABLE_OWL_GROUP,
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

export const roundedLayoutLength = (value) =>
	Math.round(value * TENTHS) / TENTHS;
export const inPixels = (value) => roundedLayoutLength(value) + PX;

function setLengths(el, lengths) {
	for (const [name, value] of Object.entries(lengths))
		el.style.setProperty(LAYOUT_PROPERTY_PREFIX + name, inPixels(value));
}

function setBox(el, name, rect) {
	setLengths(el, {
		[name + "-x"]: rect.x,
		[name + "-y"]: rect.y,
		[name + "-w"]: rect.width,
		[name + "-h"]: rect.height,
	});
}

export function clearTableLayout({ table, seats, $, $$ }) {
	for (const el of [
		table,
		...seats,
		$(TABLE_CENTRE, table),
		$(TABLE_OWL_GROUP, table),
		...$$(CRITTER, table),
	]) {
		for (const name of [...el.style])
			if (name.startsWith(LAYOUT_PROPERTY_PREFIX))
				el.style.removeProperty(name);
	}
	for (const el of seats) {
		el.removeAttribute("data-place");
		const hand = $(HAND, el);
		hand.removeAttribute("data-hand-scroll");
		hand.tabIndex = 0;
	}
	for (const el of $$(CRITTER, table)) el.removeAttribute("data-left-out");
}

export function paintHandScroll(hand, scrolls) {
	hand.toggleAttribute("data-hand-scroll", scrolls);
	// A scrolling hand is a region that keyboard focus can reach before its cards.
	hand.tabIndex = scrolls ? 0 : -1;
}

export function applySeatPlace(el, seat, $) {
	el.dataset.place = seat.at;
	setBox(el, PLATE_BOX, seat.plate);
	if (!seat.row) return;
	const { x, y, width, cardWidth, step, exposedWidth, isScrolling } = seat.row;
	setLengths(el, {
		"row-x": x,
		"row-y": y,
		"row-w": width,
		"row-step": step,
		"hand-card-width": cardWidth,
		"hand-exposed-width": exposedWidth,
	});
	paintHandScroll($(HAND, el), isScrolling);
}

export function applyTableCentre(
	{ table, $ },
	{ centre, board, labelHeight, boardWidth },
) {
	const el = $(TABLE_CENTRE, table);
	if (centre) {
		setBox(el, "deck", centre.deck);
		setBox(el, "lantern", centre.lantern);
		setBox(el, "pile", centre.pile);
		setLengths(el, { "label-h": labelHeight });
	}
	if (board) {
		setBox(el, "board", board);
		setLengths(el, { "board-gap": board.gap, "board-w": boardWidth });
		paintFlashColumns(table, board.columns);
	}
}

export function applyCreatures(table, $, creatures) {
	for (const name of [CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM]) {
		const el = $(".c-" + name, table);
		const rect = creatures[name];
		const group = el.closest(TABLE_OWL_GROUP);
		el.toggleAttribute("data-left-out", !rect);
		if (rect)
			setLengths(group ?? el, {
				"critter-x": rect.x,
				"critter-y": rect.y,
				"critter-w": rect.width,
			});
	}
}

export function applyHandPoses(hands, seats) {
	hands.forEach((hand, index) => {
		hand.forEach((li, i) => {
			const pose = seats[index].row.poses[i];
			li.style.setProperty("--hand-turn", pose.rotate + "deg");
			setLengths(li, { "hand-shift": pose.dx, "hand-drop": pose.dy });
		});
	});
}

export const paintHandWidth = (table, width) =>
	setLengths(table, { "table-hand-width": width });

export const paintTitleBottom = (table, bottom) =>
	setLengths(table, { "table-title-bottom": bottom });

function paintFlashColumns(table, columns) {
	table.style.setProperty("--flash-columns", columns);
}

export function paintFlashSpacing(table, columns, gap) {
	paintFlashColumns(table, columns);
	setLengths(table, { "flash-gap": gap });
}
