// The play session driven through its page in scenarios.

import assert from "node:assert/strict";
import { it } from "node:test";
import { forest } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import {
	availableAction,
	BOARD_SIZE,
	ANSWER_MS as FLASH_ANSWER_MS,
	makeCards,
	makeKeeper,
	makeTable,
	START_MS,
} from "../../fixtures/cloudforest/flash-table-fixture.mjs";

import { openSession } from "../../fixtures/cloudforest/play-session-fixture.mjs";

readPageInputs();

it("a day away leaves the covered question paused at its saved time without repeating a verdict", async () => {
	const { page, open, at } = await openSession();
	const spentMs = 17000;
	const dayMs = 86400000;
	const choose = page.actions().find((action) => action.type === "play");
	assert.ok(choose, "the table offers a question");
	await page.applyPlayAction(choose);
	page.applyQuestionShown(page.table);
	at(spentMs);
	await page.applyPlayAction({ type: "pause" });
	assert.equal(page.table.answerLeftMs, 103000);
	assert.deepEqual(page.table.results, []);
	const question = structuredClone(page.table.question);
	at(spentMs + dayMs);
	const events = [];
	const restored = open((_, batch) => events.push(...batch));

	await restored.applyPlayCheckpoint();

	assert.deepEqual(restored.table?.covers, ["pause"]);
	assert.deepEqual(restored.table.question, question);
	assert.equal(restored.table.answerLeftMs, 103000);
	assert.equal(restored.table.runningSince, null);
	assert.deepEqual(restored.table.results, []);
	assert.deepEqual(events, []);
	await restored.applyPlayAction({ type: "resume" });
	const card = forest.cards.find((targetCard) => targetCard.id === question.id);
	assert.ok(card, "the saved question belongs to the current deck");
	for (const choice of card.right) {
		const pick = restored
			.actions()
			.find((action) => action.type === "pick" && action.choice === choice);
		assert.ok(pick, `the table offers the correct choice ${choice}`);
		await restored.applyPlayAction(pick);
	}
	const confirm = restored
		.actions()
		.find((action) => action.type === "confirm");
	assert.ok(confirm, "the chosen answer can be confirmed");
	const token = restored.table;
	await restored.applyPlayAction(confirm, token);
	await restored.applyPlayAction(confirm, token);
	assert.deepEqual(
		events.filter((event) => event.type === "verdict").map((event) => event.id),
		[question.id],
	);
	assert.equal(restored.table.results.length, 1);
	assert.equal(restored.table.results[0].outcome, "right");

	const accepted = structuredClone(restored.table);
	const replayedEvents = [];
	at(spentMs + 2 * dayMs);
	const judged = open((_, batch) => replayedEvents.push(...batch));

	await judged.applyPlayCheckpoint();
	await judged.applyPlayAction(confirm, token);

	assert.deepEqual(judged.table?.covers, ["pause"]);
	assert.equal(judged.table.runningSince, null);
	assert.deepEqual(judged.table.question, accepted.question);
	assert.deepEqual(judged.table.results, accepted.results);
	assert.deepEqual(replayedEvents, []);
});

it("a show queued after hide restores visibility and awaits explicit resume", async () => {
	const { page, at } = await openSession();
	await page.applyPlayAction({ type: "pause" });
	at(5001);
	const hide = page.applyVisibility(true);
	at(3605001);
	const visible = page.applyVisibility(false);
	await Promise.all([hide, visible]);
	assert.deepEqual(page.table.covers, ["pause"]);
	assert.equal(page.table.visible, true);
	assert.equal(page.table.runningSince, null);
	assert.equal(page.table.activeMs, 0);
});

it("a visibility signal and a player move for a replaced table cannot act on its replacement", async () => {
	const { page, draft } = await openSession();
	const token = page.table;
	await Promise.all([
		page.start(draft),
		page.applyVisibility(true),
		page.applyPlayAction({ type: "pause" }, token),
	]);
	assert.notEqual(page.table.tableId, token.tableId);
	assert.deepEqual(page.table.covers, []);
});

it("queued player input still requires the current revision", async () => {
	const { page, at } = await openSession();
	at(5000);
	await Promise.all([
		page.applyPlayAction({ type: "clock" }),
		page.applyPlayAction({ type: "pause" }),
	]);
	assert.deepEqual(page.table.covers, []);
	assert.equal(page.table.runningSince, 5000);
});

it("Show answer before expiry stops the timer while a clock save is queued", async () => {
	const cards = makeCards(Array(BOARD_SIZE).fill("low"));
	const { engine, draft, inputs } = makeTable({ cards, seed: 0 });
	const entered = Promise.withResolvers();
	const release = Promise.withResolvers();
	let holdNextCommit = false;
	const { keeper } = makeKeeper(new Map(), async (operation) => {
		if (holdNextCommit) {
			holdNextCommit = false;
			entered.resolve();
			await release.promise;
		}
		return operation();
	});
	let now = START_MS;
	const session = buildPlaySession({
		engine,
		keeper,
		now: () => now,
		opening: () => inputs,
		paint: () => undefined,
	});
	await session.start(draft);
	await session.applyPlayAction(
		availableAction({ engine, table: session.table, type: "choose" }),
	);
	session.applyQuestionShown(session.table);

	now = START_MS + 5_000;
	const token = session.table;
	holdNextCommit = true;
	const ticking = session.applyPlayAction(
		availableAction({ engine, table: token, type: "clock" }),
		token,
	);
	await entered.promise;
	const showing = session.applyPlayAction(
		availableAction({ engine, table: session.table, type: "show" }),
	);
	release.resolve();
	await Promise.all([ticking, showing]);

	now = START_MS + FLASH_ANSWER_MS;
	await session.applyPlayAction(
		availableAction({ engine, table: session.table, type: "clock" }),
	);
	assert.deepEqual(
		{
			phase: session.table.phase,
			outcome: session.table.results.at(-1)?.outcome ?? null,
		},
		{ phase: "shown", outcome: null },
		"The pre-deadline press must leave the revealed answer awaiting a verdict",
	);
});
