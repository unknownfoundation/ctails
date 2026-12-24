// What the browser stores keep when a game finishes and when the browser refuses a read or a write.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	act,
	active,
	answerKey,
	BOARD_SIZE,
	current,
	defaults,
	draft,
	finished,
	flashKey,
	ids,
	ladderDraft,
	ladderEngine,
	ladderKey,
	newKeeper,
	oneBoardEngine,
	settingsKey,
	soundKey,
	visit,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import {
	storedSnapshot,
	storeFixture,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";
import { catalogue } from "../../../support/cloudforest/read-setup-catalogue.mjs";

const RESET_OPEN_PATTERN = /reset\.open/;

readPageInputs();

const DURABLE_LADDER_REVISION = 3;

const refuseNextFlashCheckpoint = async ({ store, play }) => {
	const write = store.setItem;
	store.setItem = (key, value) => {
		if (key === flashKey) throw new Error("checkpoint write denied");
		write(key, value);
	};
	try {
		await act(play, "choose");
	} finally {
		store.setItem = write;
	}
};

for (const leaving of [
	{
		event: "confirmed End game",
		go: async ({ play }) => {
			await act(play, "pause");
			await act(play, "abandon");
		},
	},
	{
		event: "game choice",
		go: ({ play }) => play.clearPlaySession(),
	},
]) {
	const { event, go } = leaving;
	it(`${event} clears the snapshot and pointer`, async () => {
		const table = await active();
		await go(table);
		assert.equal(table.store.getItem(current), null);
		assert.equal(table.store.getItem(flashKey), null);
	});
	it(`${event} resets settings and remembers the typed names`, async () => {
		const table = await active();
		await go(table);
		assert.deepEqual(visit(table.store).preferences.read(), {
			names: draft.names,
			table: null,
		});
	});
	it(`${event} keeps the recorded right IDs`, async () => {
		const table = await active();
		await go(table);
		assert.deepEqual(visit(table.store).history.buildAnsweredIds("one"), [
			ids[0],
		]);
		assert.equal(visit(table.store).preferences.read().table, null);
	});
}

it("finishing discards the position and a subsequent reload has no game", async () => {
	const { store } = await finished();
	assert.equal(store.getItem(flashKey), null);
	assert.equal(visit(store).keeper.loadPlayCheckpoint().table, null);
	assert.equal(JSON.parse(store.getItem(settingsKey)).table.game, "flash");
});

it("finishing keeps the settings through the result", async () => {
	const { preferences } = await finished();
	assert.deepEqual(preferences.read().table, draft);
});

it("finishing keeps the right IDs and settings through the result", async () => {
	const { history, preferences } = await finished();
	assert.ok(history.buildAnsweredIds("one").length >= BOARD_SIZE);
	assert.deepEqual(preferences.read().table, draft);
});

it("reload resumes the final Flash verdict and Continue clears the save while keeping both right IDs", async () => {
	const { store, play } = visit(storeFixture(), oneBoardEngine);
	await play.start(draft);
	await act(play, "choose");
	const firstId = play.table.question.id;
	for (let turn = 0; turn < BOARD_SIZE - 1; turn++) {
		await act(play, "show");
		await act(play, "mark", { outcome: turn === 0 ? "right" : "wrong" });
		await act(play, "next");
		await act(play, "choose");
	}
	assert.deepEqual(visit(store).history.buildAnsweredIds("one"), [firstId]);
	const finalId = play.table.question.id;
	await act(play, "show");
	await act(play, "mark", { outcome: "right" });

	const judged = visit(store, oneBoardEngine);
	const restored = await judged.play.applyPlayCheckpoint();
	assert.equal(store.getItem(current), flashKey);
	assert.equal(restored.table?.phase, "judged");
	assert.deepEqual(restored.table.covers, ["pause"]);
	assert.equal(restored.table.question?.id, finalId);
	assert.equal(restored.table.results.at(-1)?.outcome, "right");
	assert.deepEqual(restored.events, []);
	assert.deepEqual(judged.history.buildAnsweredIds("one"), [firstId, finalId]);
	await act(judged.play, "resume");
	const completed = await act(judged.play, "next");

	assert.deepEqual(
		completed.events
			.filter((event) => event.type === "ended")
			.map((event) => event.reason),
		["board-empty"],
	);
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);
	const reloaded = visit(store, oneBoardEngine);
	await reloaded.play.applyPlayCheckpoint();
	assert.equal(reloaded.play.table, null);
	assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [
		firstId,
		finalId,
	]);
});

it("the catalogue has no reset control for table settings", () => {
	assert.doesNotMatch(catalogue(), RESET_OPEN_PATTERN);
});

it("browser-managed clearing empties history", async () => {
	const { store, history } = await active();
	store.removeItem(answerKey);
	assert.deepEqual(history.buildAnsweredIds("one"), []);
});

it("a refused game read keeps live progress and a new visit has no position", async () => {
	const { store, play } = await active();
	const get = store.getItem;
	store.getItem = (key) => {
		if (key === current) throw Error("read denied");
		return get(key);
	};
	await act(play, "choose");
	assert.ok(play.table.question);
	assert.equal(newKeeper(store).loadPlayCheckpoint().table, null);
});

it("a refused settings read keeps visit settings and a new visit uses defaults", async () => {
	const { store, preferences } = await active();
	store.getItem = () => {
		throw Error("read denied");
	};
	assert.deepEqual(preferences.read().table, draft);
	assert.deepEqual(visit(store).preferences.buildNewTableSettings(defaults), {
		...defaults,
		names: [],
	});
});

it("a refused answers read keeps visit answers and a new visit starts empty", () => {
	const { store, history } = visit();
	history.saveAnsweredId("one", ids[0]);
	store.getItem = () => {
		throw Error("read denied");
	};
	assert.deepEqual(history.buildAnsweredIds("one"), [ids[0]]);
	assert.deepEqual(visit(store).history.buildAnsweredIds("one"), []);
});

it("a refused game write keeps play in memory and retains the last whole durable position", async () => {
	const { store, play } = await active();
	const prior = storedSnapshot(store);
	store.setItem = () => {
		throw Error("write denied");
	};
	await act(play, "choose");
	await act(play, "show");
	assert.ok(play.table.question.revealed);
	assert.deepEqual(storedSnapshot(store), prior);
});

it("a refused checkpoint reloads the previous table with both successful name edits", async () => {
	const { store, play, preferences } = await active();
	const second = visit(store);
	preferences.saveSeatNames(["Greta", "", "Lin"]);
	const names = second.preferences.read().names;
	names[2] = "Mika";
	second.preferences.saveSeatNames(names);
	const prior = storedSnapshot(store);

	await refuseNextFlashCheckpoint({ store, play });

	assert.equal(play.table.revision, 1);
	assert.equal(store.getItem(current), flashKey);
	assert.equal(prior.revision, 0);
	assert.deepEqual(storedSnapshot(store), prior);
	const reloaded = visit(store);
	await reloaded.play.applyPlayCheckpoint();
	assert.deepEqual(reloaded.play.table, { ...prior, covers: ["pause"] });
	assert.deepEqual(reloaded.preferences.readSettingsForTable(prior.tableId), {
		...draft,
		names: ["Greta", "", "Mika"],
	});
});

it("End in a volatile visit leaves a later Start and its accepted answer intact and keeps its setup", async () => {
	const first = await active();
	first.store.setItem(soundKey, "off");
	await refuseNextFlashCheckpoint(first);
	assert.equal(first.play.table.revision, 1);
	assert.equal(storedSnapshot(first.store).revision, 0);
	const second = visit(first.store, ladderEngine, "newer-durable-ladder");
	await second.play.start(ladderDraft);
	const id = second.play
		.actions()
		.find((action) => action.type === "play" && action.id !== ids[0]).id;
	await act(second.play, "play", { id });
	const questionId = second.play.table.question.id;
	await act(second.play, "show");
	await act(second.play, "mark", { outcome: "right" });
	const snapshot = first.store.getItem(ladderKey);
	const setup = first.store.getItem(settingsKey);
	const history = first.store.getItem(answerKey);

	await act(first.play, "pause");
	const ended = await act(first.play, "abandon");

	assert.deepEqual(ended.events, [{ type: "abandoned" }]);
	const reloaded = visit(first.store, ladderEngine);
	await reloaded.play.applyPlayCheckpoint();
	assert.deepEqual(
		[reloaded.play.table?.tableId, reloaded.play.table?.revision],
		["newer-durable-ladder", DURABLE_LADDER_REVISION],
	);
	assert.equal(first.store.getItem(current), ladderKey);
	assert.equal(first.store.getItem(ladderKey), snapshot);
	assert.equal(first.store.getItem(flashKey), null);
	assert.equal(first.store.getItem(answerKey), history);
	assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [
		ids[0],
		questionId,
	]);
	assert.equal(first.store.getItem(soundKey), "off");
	assert.deepEqual(
		reloaded.preferences.readSettingsForTable("newer-durable-ladder"),
		ladderDraft,
	);
	assert.equal(first.store.getItem(settingsKey), setup);
});

it("returning to game choice in a volatile visit keeps the later setup, checkpoint and answers", async () => {
	const first = await active();
	await refuseNextFlashCheckpoint(first);
	const second = visit(first.store, ladderEngine, "newer-ladder");
	await second.play.start(ladderDraft);
	const snapshot = first.store.getItem(ladderKey);
	const history = first.store.getItem(answerKey);

	await first.play.clearPlaySession();

	assert.equal(first.store.getItem(current), ladderKey);
	assert.equal(first.store.getItem(ladderKey), snapshot);
	assert.equal(first.store.getItem(answerKey), history);
	assert.deepEqual(
		visit(first.store).preferences.readSettingsForTable("newer-ladder"),
		ladderDraft,
	);
});

it("End in a volatile visit can clear its own still-current durable checkpoint", async () => {
	const first = await active();
	await refuseNextFlashCheckpoint(first);
	assert.equal(first.play.table.revision, 1);
	assert.equal(storedSnapshot(first.store).revision, 0);

	await act(first.play, "pause");
	await act(first.play, "abandon");

	assert.equal(first.store.getItem(current), null);
	assert.equal(first.store.getItem(flashKey), null);
	assert.deepEqual(visit(first.store).history.buildAnsweredIds("one"), [
		ids[0],
	]);
	assert.deepEqual(visit(first.store).preferences.read(), {
		names: draft.names,
		table: null,
	});
});

for (const hasReplacement of [false, true]) {
	const result = hasReplacement
		? "preserves the later Ladder checkpoint and setup"
		: "clears its own checkpoint and keeps its setup";
	it(`a volatile Flash board finishes with no stock and ${result}`, async () => {
		const first = await active();
		const { store, play } = first;
		await refuseNextFlashCheckpoint(first);
		assert.equal(storedSnapshot(store).revision, 0);
		if (hasReplacement)
			await visit(store, ladderEngine, "later-ladder").play.start(ladderDraft);
		const expectedKey = hasReplacement ? ladderKey : null;
		const replacement = store.getItem(ladderKey);
		const setup = store.getItem(settingsKey);
		const history = store.getItem(answerKey);

		assert.equal(play.table.stock.length, 0);
		for (let turn = 0; turn < BOARD_SIZE; turn++) {
			if (turn !== 0) await act(play, "choose");
			await act(play, "show");
			await act(play, "mark", { outcome: "wrong" });
			await act(play, "next");
		}

		assert.equal(play.table.report.reason, "board-empty");
		assert.equal(play.table.completedTurns, BOARD_SIZE);
		assert.equal(store.getItem(current), expectedKey);
		assert.equal(store.getItem(flashKey), null);
		assert.equal(store.getItem(ladderKey), replacement);
		assert.equal(store.getItem(settingsKey), setup);
		assert.equal(store.getItem(answerKey), history);
		if (hasReplacement) {
			const scheduleMotionTask = visit(store, ladderEngine);
			assert.equal(
				(await scheduleMotionTask.play.applyPlayCheckpoint()).table?.tableId,
				"later-ladder",
			);
			assert.deepEqual(
				scheduleMotionTask.preferences.readSettingsForTable("later-ladder"),
				ladderDraft,
			);
		} else {
			const scheduleMotionTask = visit(store);
			assert.equal(
				(await scheduleMotionTask.play.applyPlayCheckpoint()).table,
				null,
			);
			assert.deepEqual(scheduleMotionTask.preferences.read().table, draft);
		}
	});
}

it("a refused settings write keeps the chosen settings in the visit", () => {
	const { store, preferences } = visit();
	store.setItem = () => {
		throw Error("write denied");
	};
	preferences.save(draft);
	assert.deepEqual(preferences.read().table, draft);
});

it("a refused answers write keeps a new right ID in the visit", () => {
	const { store, history } = visit();
	store.setItem = () => {
		throw Error("write denied");
	};
	history.saveAnsweredId("one", ids[0]);
	assert.deepEqual(history.buildAnsweredIds("one"), [ids[0]]);
});
