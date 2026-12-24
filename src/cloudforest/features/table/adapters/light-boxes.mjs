import {
	CARD,
	FRONT_STACK,
	GLOW,
	HAND,
	HAND_CARD_ITEM,
	HAND_TABLE_ATTRIBUTE,
	RETIRED_HAND_CARDS,
} from "../consts/table-markup.mjs";

export const isHandTable = (table) => table.hasAttribute(HAND_TABLE_ATTRIBUTE);

export const readLanternLight = (table, findElement) =>
	findElement(GLOW, table).getBoundingClientRect();

export const readDeckLight = (table, findElement) =>
	findElement(FRONT_STACK, table)?.getBoundingClientRect();

export const readHandLight = (seat, findElement, selectElements) => {
	const hand = findElement(HAND, seat);
	if (!hand || hand.hidden) return;
	const cards = selectElements(HAND_CARD_ITEM, hand)
		.filter((listItem) => !listItem.matches(RETIRED_HAND_CARDS))
		.map((listItem) => listItem.getBoundingClientRect());
	const box = hand.getBoundingClientRect();
	const cardHeight = cards.length
		? findElement(CARD, hand).offsetHeight
		: undefined;
	return { cards, box, cardHeight };
};

export const readOpeningLightAnimations = (table) =>
	Array.from(table.querySelectorAll(".dark,.rays")).flatMap((element) =>
		element.getAnimations(),
	);
