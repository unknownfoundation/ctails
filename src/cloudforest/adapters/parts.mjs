// Parts are checked by the family loader before they are supplied to the table.
import { logError } from "../../shared/logger.mjs";
import { STYLE_END_ID } from "../consts/page-markup.mjs";
import { readPageNotices } from "../../shared/windows/page-notices.mjs";
import { formatWord } from "./script-words.mjs";
import {
	PARTS_DIRECTORY,
	TABLE_STYLE_FILE,
	DECK_PART_PREFIX,
} from "../consts/resource-addresses.mjs";
import { pageDocument, root } from "../board-page.mjs";

let loader;
export let decks;
let tableStyles;
export const ForestPartError = class ForestPartError extends Error {
	constructor(message, options) {
		super(message, options);
		this.name = "ForestPartError";
	}
};

export async function loadPart(name) {
	const result = await loader.retry(name);
	if (result.state !== "ready") throw new ForestPartError(result.reason);
	return result.content;
}

export function showForestNotice(key, owner, retry) {
	readPageNotices().show({ owner, words: formatWord(key), label: key, retry });
}

export function showPartError(error, owner, retry) {
	if (!(error instanceof ForestPartError)) return showGameProblem(error);
	logError(error);
	showForestNotice("notice.part", owner, retry);
}

export function showGameProblem(error) {
	logError(error);
	showForestNotice("notice.problem", startGameReload, startGameReload);
}

export function loadTableStyles() {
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
}
export async function loadDecks(ids) {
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
}
export function startParts() {
	loader = window.CTales.parts.start({
		base: `${PARTS_DIRECTORY}/`,
		index: root?.dataset?.partList || undefined,
	});
	decks = new Map();
}

function startGameReload() {
	location.reload();
}
