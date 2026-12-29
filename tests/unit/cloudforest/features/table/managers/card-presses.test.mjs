// An active question receives Escape before the lifted-card or table handlers.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { bindPauseControls } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startCardPresses } from "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import { bindQuestionWindowElements } from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { playingCards } from "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { bindTableSessionActions } from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { bindKeyboard } from "../../../../../../src/shared/keyboard/keyboard.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";

describe("Escape at the table", () => {
	let play, page, table, question, press;
	beforeEach(async (test) => {
		({ page, play } = await active({
			test,
			gameId: "last-card",
			query: "screen=setup&step=game&game=last-card&seed=0",
		}));
		table = page.getElementById("table");
		question = page.createElement("dialog");
		question.hidden = true;
		table.append(question);
		bindQuestionWindowElements(question, {});
		bindPauseControls(
			null,
			page.getElementById("pause"),
			page.getElementById("lamp"),
		);
		bindTableSessionActions({});
		startCardPresses(() => undefined);
		bindKeyboard([{ action: "closeTopLayer", keys: ["Escape"] }], []);
		press = async () => {
			let prevented = false;
			const event = {
				key: "Escape",
				target: table,
				preventDefault: () => {
					prevented = true;
				},
			};
			for (const listener of page.listeners.get("keydown")) listener(event);
			await new Promise((resolve) => setImmediate(resolve));
			return prevented;
		};
	});
	it("routes Escape to Pause while the question is open", async () => {
		await play.applyPlayAction(
			play.actions().find((action) => action.type === "play"),
		);
		question.hidden = false;
		const opened = structuredClone(play.table.question);
		assert.equal(await press(), true);
		assert.deepEqual(play.table.covers, ["pause"]);
		assert.deepEqual(play.table.question, opened);
		assert.equal(play.table.endReason, null);
	});
	it("Escape with nothing open over the table pauses it and from the pause plays on", async () => {
		assert.equal(await press(), true);
		assert.deepEqual(play.table.covers, ["pause"]);
		assert.equal(await press(), true);
		assert.deepEqual(play.table.covers, []);
	});
	it("Escape leaves the required suit choice open, including after resuming Pause", async () => {
		const joker = play
			.actions()
			.find(
				(action) =>
					action.type === "play" &&
					play.table.cardPlaces[action.id].kind === "joker",
			);
		assert.ok(joker);
		await play.applyPlayAction(joker);
		for (const [type, choice] of [["pick", "answer"], ["confirm"], ["next"]]) {
			const action = play
				.actions()
				.find(
					(row) =>
						row.type === type &&
						(choice === undefined || row.choice === choice),
				);
			assert.ok(action, type);
			await play.applyPlayAction(action);
		}
		assert.equal(play.table.phase, "suit");
		const suitPending = structuredClone(play.table.lastCard.pending);
		assert.equal(await press(), false);
		assert.equal(play.table.phase, "suit");
		assert.deepEqual(play.table.lastCard.pending, suitPending);
		assert.deepEqual(play.table.covers, []);
		await play.applyPlayAction(
			play.actions().find((action) => action.type === "pause"),
		);
		assert.equal(await press(), true);
		assert.deepEqual(play.table.covers, []);
		assert.equal(play.table.phase, "suit");
		await play.applyPlayAction(
			play.actions().find((action) => action.type === "nameSuit"),
		);
		assert.notEqual(play.table.phase, "suit");
	});
	it("Escape leaves a hidden table alone", async () => {
		table.hidden = true;
		assert.equal(await press(), false);
		assert.deepEqual(play.table.covers, []);
		table.hidden = false;
	});
	it("Escape leaves an ended table alone", async () => {
		for (let step = 0; step < 2000 && !play.table.endReason; step++) {
			const actions = play.actions();
			const cardQuestion = play.table.question;
			const action = [
				"confirm",
				"next",
				"remove",
				"nameSuit",
				"show",
				"mark",
				"play",
				"draw",
				"pick",
			]
				.map((type) =>
					actions.find(
						(row) =>
							row.type === type &&
							(type !== "pick" ||
								playingCards.get(cardQuestion.id).right.includes(row.choice)) &&
							(type !== "mark" || row.outcome === "right"),
					),
				)
				.find(Boolean);
			assert.ok(action, play.table.phase);
			await play.applyPlayAction(action);
		}
		assert.equal(play.table.endReason, "empty-hand");
		assert.equal(await press(), false);
	});
});
