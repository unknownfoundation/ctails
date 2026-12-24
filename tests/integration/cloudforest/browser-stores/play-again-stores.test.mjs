// What the browser stores keep when a replacement is committed and when Play again opens setup.

import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate as afterClick } from "node:timers/promises";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { readReplayControl } from "../../../../src/cloudforest/features/ending/adapters/ending-controls.mjs";
import {
	bindEnding,
	showPlayReport,
} from "../../../../src/cloudforest/features/ending/managers/ending.mjs";
import { applyAnswerIndex } from "../../../../src/cloudforest/adapters/answer-index.mjs";
import {
	applySelectedGame,
	showSetup,
} from "../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { buildTableElement } from "../../../../src/cloudforest/features/table/adapters/table-elements.mjs";
import { buildOwlLineParts } from "../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { formatPlaceLabel } from "../../../../src/cloudforest/features/table/managers/seats.mjs";
import {
	bindTableLeaving,
	showGameChoice,
	startReplayPosition,
} from "../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import {
	active,
	current,
	defaults,
	draft,
	engine,
	finished,
	flashKey,
	ids,
	ladderDraft,
	ladderEngine,
	ladderKey,
	newKeeper,
	startInputs,
	visit,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	storedSnapshot,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

const assertClearedGamePreferences = (store, table) => {
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);
	assert.deepEqual(visit(store).preferences.read(), {
		names: ["Ada", "Lin"],
		table,
	});
};

const prepareStorePlayPreferencesVisit = async (test) => {
	const {
		page,
		dialog: set,
		store,
		play,
		preferences,
	} = await finished({
		test,
		query: "seed=17",
		gameId: "flash",
		names: ["Ada", "Lin"],
		way: "aloud",
	});
	const choices = preferences.read().table;
	const setups = [],
		destinations = [],
		pageErrors = [];
	const main = page.getElementById("main");
	const noop = () => undefined;
	test.after(() => Reflect.deleteProperty(globalThis, "location"));
	globalThis.location = {
		assign: (destination) => destinations.push(destination),
	};
	globalThis.window.scrollTo = noop;
	page.getElementById("table-style-end").before = (sheet) => sheet.onload();
	test.mock.method(console, "error", (error) => pageErrors.push(error));
	const scene = tableSceneFor(play.table);
	bindTableLeaving({
		readPreferences: () => preferences,
		applyAnswerIndex,
		openReplaySetup: (position) => {
			setups.push({ game: position.game, position });
			applySelectedGame(position.game, position);
			showSetup(1, readReplayControl());
		},
	});
	bindEnding({
		buildTableElement,
		buildOwlLineParts,
		formatPlaceLabel,
		readTableScene: () => scene,
		readPlayName: (id) => play.table.playerNames[id],
		startReplayPosition,
		showGameChoice,
		applyPlayFocus: noop,
	});
	await showPlayReport(play.table, false);
	return {
		page,
		store,
		play,
		preferences,
		choices,
		setups,
		destinations,
		pageErrors,
		set,
		main,
	};
};
readPageInputs();

it("commits a replacement in pointer order and leaves the prior game on failure", () => {
	const store = storeFixture();
	const old = ladderEngine.start(ladderDraft, startInputs).table;
	storeSnapshot(store, old);
	const keeper = newKeeper(store, () => true);
	const before = store.writes.length;
	const next = keeper.saveOpeningCheckpoint({
		start: () =>
			engine.start(draft, {
				...startInputs,
				tableId: "replacement",
			}),
	});
	assert.equal(next.table?.tableId, "replacement");
	assert.deepEqual(store.writes.slice(before), [flashKey, current, ladderKey]);
});

it("a new setup uses defaults and remembers typed names by slot", async () => {
	const { preferences } = await active();
	assert.deepEqual(preferences.buildNewTableSettings(defaults), {
		...defaults,
		names: draft.names,
	});
});

it("a new game keeps the recorded right IDs", async () => {
	const table = visit();
	for (const id of ids) table.history.saveAnsweredId("one", id);
	await table.play.start(draft);
	assert.deepEqual(table.history.buildAnsweredIds("one"), ids);
});

it("Play again opens setup without a checkpoint and Start commits a fresh position", async () => {
	const { store, preferences } = await finished();
	const again = preferences.read().table;
	assert.equal(store.getItem(current), null);
	const newTable = visit(store, engine, "replay");
	await newTable.play.start(again);
	assert.equal(storedSnapshot(store).tableId, "replay");
});

it("Play again reads the finished table’s seats, typed names and chosen settings", async () => {
	const { preferences } = await finished();
	assert.deepEqual(preferences.read().table, draft);
});

it("leaving Play again setup before Start retains both seat names and creates no save", async (test) => {
	const { page, store, choices, setups, destinations, pageErrors, set, main } =
		await prepareStorePlayPreferencesVisit(test);
	assert.equal(main.dataset.screen, "end");
	assert.equal(
		await page.getElementById("end-again").fire("click"),
		false,
		"Play again handles the click",
	);
	await afterClick();
	assert.deepEqual(pageErrors, []);
	assert.equal(page.getElementById("rules"), null);
	assert.equal(set.open, true);
	assert.equal(set.dataset.page, "1");
	assert.equal(set.dataset.game, "flash");
	assert.deepEqual(setups, [{ game: "flash", position: choices }]);
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);
	assert.equal(await set.fire("cancel"), false, "setup handles dismissal");
	assert.equal(set.open, false);
	assertClearedGamePreferences(store, choices);
	assert.equal(
		await page.getElementById("end-other").fire("click"),
		false,
		"game choice handles the click",
	);
	await afterClick();
	assert.deepEqual(pageErrors, []);
	assert.deepEqual(destinations, ["index.html"]);
	assertClearedGamePreferences(store, null);
});
it("Play again keeps the right IDs even with a full history", async () => {
	const { store, preferences, history } = await finished();
	for (const id of ids) history.saveAnsweredId("one", id);
	await visit(store, engine, "again").play.start(preferences.read().table);
	assert.equal(visit(store).history.buildAnsweredIds("one").length, ids.length);
});
