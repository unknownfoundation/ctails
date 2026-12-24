import { pageDocument } from "../../../adapters/board-page.mjs";
import {
	OWL_PORTRAIT_SLOT_PATTERN,
	OWL_SLOT_PATTERN,
} from "../../../engine/owl-prompt.mjs";
import { formatPortraitAddress } from "../../../shared/format-portrait-address.mjs";
import {
	ANNOUNCER_ID,
	DECK_BADGE,
	GAME_PANEL_SELECTOR_PREFIX,
	HEAP_CLASS,
	LAMP_CONTROL_ID,
	PAUSE_CONTROL_ID,
	RUNG_BAR_CLASS,
	SCORE_LINE,
	SEAT_IS_TURN,
} from "../consts/table-markup.mjs";

const OWL_WORDS_CLASS = "owl-words";

export const readTurnSeat = (table, findElement, seats) =>
	findElement(SEAT_IS_TURN, table) || seats[0];

export const readBoardPanel = (table, findElement, game) =>
	findElement(GAME_PANEL_SELECTOR_PREFIX + game, table);

export const readPreviousBoardState = (table, page) => ({
	state: table.dataset.gameState,
	move: page.activeElement?.dataset?.move,
});

export const buildPlayElement = ({ page, tag, className, text }) => {
	const element = page.createElement(tag);
	element.className = className;
	if (text !== undefined) element.textContent = text;
	return element;
};

export const readTablePhase = (table) => table.dataset.state;

export const readSeatId = (seat) => seat.dataset.seat;

export const readTableCover = (table) => table.dataset.cover;

export const readDeckBadge = (deck) => deck.querySelector(DECK_BADGE);

export const readSeatScore = (seat, findElement) =>
	findElement(SCORE_LINE, seat);

export const readRungBar = (seat, findElement) =>
	findElement(`.${RUNG_BAR_CLASS}`, seat);

export const readTableControls = (page, table, findElement) => [
	findElement(`.${HEAP_CLASS} .lantern`, table),
	page.getElementById(PAUSE_CONTROL_ID),
	page.getElementById(LAMP_CONTROL_ID),
];

export const readTableAnnouncer = (page) => page.getElementById(ANNOUNCER_ID);

export const buildTableElement = (tag, className, text) => {
	return buildPlayElement({ page: pageDocument, tag, className, text });
};

export const buildOwlPortrait = (createElement, animal, description = "") => {
	const portrait = createElement("img", "owl-actor");
	portrait.src = formatPortraitAddress(animal);
	portrait.alt = description;
	return portrait;
};

export const buildOwlLineElements = ({
	buildTableElement: createElement,
	template,
	fields,
	animals,
}) => {
	return template
		.split(
			new RegExp(
				OWL_PORTRAIT_SLOT_PATTERN.source,
				OWL_PORTRAIT_SLOT_PATTERN.flags,
			),
		)
		.flatMap((part) => {
			const slot = part.slice(1, -1);
			if (Object.hasOwn(animals, slot) && part === `{${slot}}`)
				return [
					buildOwlPortrait(createElement, animals[slot](), fields[slot] ?? ""),
				];
			const words = part.replace(
				new RegExp(OWL_SLOT_PATTERN.source, OWL_SLOT_PATTERN.flags),
				(_match, key) => fields[key] ?? "",
			);
			return words.trim()
				? [createElement("span", OWL_WORDS_CLASS, words)]
				: [];
		});
};
