import { PAUSE_RULES, RULES_OPEN } from "../consts/table-markup.mjs";

export function paintOpeningSeats(main, table, seats) {
	main.dataset.seats = seats;
	table.dataset.seats = seats;
}

export function paintRulesAddress(page, findElement, address) {
	for (const link of [
		page.getElementById(RULES_OPEN),
		findElement(PAUSE_RULES),
	])
		link.href = address;
}

export const readTableCreature = (table, findElement, creature) =>
	findElement(".c-" + creature, table);
