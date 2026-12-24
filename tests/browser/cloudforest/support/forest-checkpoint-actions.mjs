import assert from "node:assert/strict";
import { findCheckpointKey } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { forestControl } from "../../shared/support/addresses/measure-forest-control.mjs";

const GAME_KEY = "cloudforest.current-table-key";

const TABLE = "#table";

// the pause window holds Play on, Rules and End game itself, so the table's own tools stand hidden behind its cover
const PLAY_ON = "#cover [data-go=resume]";

const readSaved = async (page) => {
	return await page.read(
		(key) => JSON.parse(localStorage.getItem(localStorage.getItem(key))),
		GAME_KEY,
	);
};

const startPublicGame = async ({
	page,
	game,
	seats,
	options: { firstSeatName, hideCaptions = false, expectSaved = true } = {},
}) => {
	await page.click(`.game-open[data-game=${game}]`);
	await page.click(`#set input[name=seats][value="${seats}"]`);
	if (firstSeatName)
		await page.read((name) => {
			const field = document.querySelector("#player-name-1");
			field.value = name;
			field.dispatchEvent(new Event("input", { bubbles: true }));
		}, firstSeatName);
	await page.click('#set[data-page="1"] .set-next');
	if (hideCaptions) await page.click("#set input[name=captions][value=off]");
	await page.press(
		"#start",
		forestControl,
		"#table .seat[aria-current=true]",
		"read",
	);
	const position = await readSaved(page);
	if (expectSaved) assert.ok(position, "the public game was stored");
	return position;
};

const waitForRestoredQuestion = async (page, saved) => {
	const readRestore = (key) => {
		const pointer = localStorage.getItem(key);
		const stored = JSON.parse(localStorage.getItem(pointer));
		return {
			pointer,
			tableId: stored?.tableId,
			revision: stored?.revision,
			screen: document.querySelector("main").dataset.screen,
			cover: document.querySelector("#table").dataset.cover,
			opening: document.documentElement.hasAttribute("data-opening-table"),
			notice: document.querySelector(".page-notice:popover-open")?.innerText,
		};
	};
	try {
		await page.until(
			(read, key, tableId) => {
				const state = read(key);
				return (
					state.tableId === tableId &&
					state.screen === "play" &&
					state.cover === "paused"
				);
			},
			"The saved question did not return behind Pause",
			readRestore,
			GAME_KEY,
			saved.tableId,
		);
	} catch (error) {
		throw new Error(
			error.message +
				" " +
				JSON.stringify(await page.read(readRestore, GAME_KEY)),
			{ cause: error },
		);
	}
};

const savedTableStorage = (table) => {
	const key = findCheckpointKey(table.game);
	return { [GAME_KEY]: key, [key]: { ...table, savedAt: Date.now() } };
};

const restore = async (page, table) => {
	await page.open("", { storage: savedTableStorage(table) });
	assert.equal((await page.active(TABLE)).dataset.cover, "paused");
	await page.press(
		PLAY_ON,
		() => !document.querySelector("#table").dataset.cover,
	);
};

export {
	GAME_KEY,
	TABLE,
	PLAY_ON,
	readSaved,
	startPublicGame,
	waitForRestoredQuestion,
	savedTableStorage,
	restore,
};
