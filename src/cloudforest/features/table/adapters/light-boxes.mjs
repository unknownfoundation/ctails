import {
	CARD,
	FRONT_STACK,
	HAND,
	HAND_CARD_ITEM,
	RETIRED_HAND_CARDS,
} from "../consts/table-markup.mjs";

export const isHandTable = (table) => table.hasAttribute("data-hand-table");

export const readLanternLight = (table, $) =>
	$(".glow", table).getBoundingClientRect();

export const readDeckLight = (table, $) =>
	$(FRONT_STACK, table)?.getBoundingClientRect();

export function readHandLight(seat, $, $$) {
	const hand = $(HAND, seat);
	if (!hand || hand.hidden) return;
	const cards = $$(HAND_CARD_ITEM, hand)
		.filter((li) => !li.matches(RETIRED_HAND_CARDS))
		.map((li) => li.getBoundingClientRect());
	const box = hand.getBoundingClientRect();
	const cardHeight = cards.length ? $(CARD, hand).offsetHeight : undefined;
	return { cards, box, cardHeight };
}
