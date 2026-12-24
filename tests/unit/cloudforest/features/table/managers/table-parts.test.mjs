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
		"({ connect: connectParts, load: loadTable })",
		{
			table: surface,
			main: {},
			pageDocument: page,
			WORDS: {},
			gameData: { offers: { "last-card": { handSize: 4 } } },
			GAME: { collect: "collect" },
			part: async (name) => parts[name],
			styleTable: async () => {},
			mountTableBoard: (_surface, board) => events.push(board),
			mountTableArt: (_surface, art) => events.push(art),
			mountQuestionWindow: (_page, _surface, markup) => ({ markup }),
			putQuestionBeforeTableTools() {},
			mountTableSeats: () => [],
			bindTableHands() {},
			readTableControls: () => [],
			setPauseControls() {},
			readTableAnnouncer: () => null,
			applyTableLabels() {},
			readWord() {},
			bindCreatures() {},
			$: () => null,
			$$: () => [],
			seats: [],
		},
	);
	connect({
		readQuestionWindow: () => current,
		setQuestionWindow: (question, timer) => {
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
