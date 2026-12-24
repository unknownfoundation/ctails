// Parts are checked by the family loader before they are supplied to the table.
import { PART_STATE } from "../../shared/consts/part-state.mjs";
import { FAMILY_GLOBAL_NAME } from "../../shared/consts/family-global.mjs";

import { STYLE_END_ID } from "../consts/page-markup.mjs";
import {
	DECK_PART_PREFIX,
	PARTS_DIRECTORY,
	TABLE_STYLE_FILE,
} from "../consts/resource-addresses.mjs";
import { pageDocument, root } from "./board-page.mjs";

let loader;

let decks;

let tableStyles;

export const ForestPartError = class ForestPartError extends Error {
	constructor(message, options) {
		super(message, options);
		this.name = "ForestPartError";
	}
};

export const hasDeck = (id) => decks.has(id);

export const readDeck = (id) => decks.get(id);

export const loadPart = async (name) => {
	const result = await loader.retry(name);
	if (result.state !== PART_STATE.ready)
		throw new ForestPartError(result.reason);
	return result.content;
};

export const loadTableStyles = () => {
	if (!tableStyles)
		tableStyles = new Promise((resolve, reject) => {
			const sheet = pageDocument.createElement("link");
			sheet.rel = "stylesheet";
			sheet.href = TABLE_STYLE_FILE;
			sheet.onload = resolve;
			sheet.onerror = () => {
				sheet.remove();
				tableStyles = null;
				reject(new ForestPartError(`${TABLE_STYLE_FILE} did not load`));
			};
			pageDocument.getElementById(STYLE_END_ID).before(sheet);
		});
	return tableStyles;
};

export const loadDecks = async (ids) => {
	await Promise.all(
		ids
			.filter((id) => !decks.has(id))
			.map(async (id) => {
				const cards = await loadPart(DECK_PART_PREFIX + id);
				decks.set(
					id,
					cards.map((card) => ({ ...card, area: id })),
				);
			}),
	);
};

export const buildPartLoader = () => {
	loader = window[FAMILY_GLOBAL_NAME].parts.start({
		base: `${PARTS_DIRECTORY}/`,
		index: root.dataset.partList || undefined,
	});
	decks = new Map();
	return loader;
};
