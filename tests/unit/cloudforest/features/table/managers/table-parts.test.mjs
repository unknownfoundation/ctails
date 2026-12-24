// The deferred table mounts only one question and keeps the supplied timer on it.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/table-parts.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("draws one question across repeated table-part loads", async () => {
	const events = [];
	let current;
	const page = {};
	const surface = {};
	const parts = {
		table: { art: "grove", words: {}, board: "board", cover: "cover" },
		"game-last-card": { markup: "question", pieces: { timer: "clock" } },
	};
	const { connect, load } = runForestModules(
		["features/table/managers/table-parts.mjs"],
		"({ connect: bindParts, load: loadTable })",
		{
			table: surface,
			main: {},
			pageDocument: page,
			words: {},
			gameData: { offers: { "last-card": { handSize: 4 } } },
			GAME: { collect: "collect" },
			loadPart: async (name) => parts[name],
			loadTableStyles: async () => {},
			paintTableBoard: (_surface, board) => events.push(board),
			paintTableArt: (_surface, art) => events.push(art),
			paintQuestionWindow: (_page, _surface, markup) => ({ markup }),
			paintQuestionBeforeTableTools() {},
			paintMountedTableSeats: () => [],
			bindTableHands() {},
			readTableControls: () => [],
			bindPauseControls() {},
			readTableAnnouncer: () => null,
			paintTableLabels() {},
			writePageWord() {},
			bindCreatures() {},
			findElement: () => null,
			selectElements: () => [],
			tableSeats: [],
		},
	);
	connect({
		readQuestionWindow: () => current,
		bindQuestionWindowElements: (question, timer) => {
			current = question;
			events.push([question.markup, timer]);
		},
		bindHandRail() {},
		bindPauseCover() {},
	});
	await load("last-card");
	await load("last-card");
	assert.deepEqual(events, ["grove", "board", ["question", "clock"], "board"]);
});
