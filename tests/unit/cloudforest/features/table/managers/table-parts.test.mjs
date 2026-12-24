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
	const { connect, load } = runForestModules({
		paths: ["features/table/managers/table-parts.mjs"],
		source: "({ connect: bindParts, load: loadTable })",
		sandbox: {
			table: surface,
			main: {},
			pageDocument: page,
			words: {},
			gameData: { offers: { "last-card": { handSize: 4 } } },
			GAME: { collect: "collect" },
			loadPart: async (name) => parts[name],
			loadTableStyles: () => Promise.resolve(),
			paintTableBoard: (_surface, board) => events.push(board),
			paintTableArt: (_surface, art) => events.push(art),
			paintQuestionWindow: (_page, _surface, markup) => ({ markup }),
			paintQuestionBeforeTableTools: () => undefined,
			paintMountedTableSeats: () => [],
			bindTableHands: () => undefined,
			readTableControls: () => [],
			bindPauseControls: () => undefined,
			readTableAnnouncer: () => null,
			paintTableLabels: () => undefined,
			writePageWord: () => undefined,
			bindCreatures: () => undefined,
			findElement: () => null,
			selectElements: () => [],
			tableSeats: [],
		},
	});
	connect({
		readQuestionWindow: () => current,
		bindQuestionWindowElements: (question, timer) => {
			current = question;
			events.push([question.markup, timer]);
		},
		bindHandRail: () => undefined,
		bindPauseCover: () => undefined,
	});
	await load("last-card");
	await load("last-card");
	assert.deepEqual(events, ["grove", "board", ["question", "clock"], "board"]);
});
