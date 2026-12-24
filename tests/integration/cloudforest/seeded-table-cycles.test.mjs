// Drive each answer policy through the public turn actions.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	game,
	ladderCards,
	lastCardCards,
	cards,
} from "../../support/cloudforest/sheet-table.mjs";

const SHORT_POOL_STRIDE = 30;
const SHORT_DECK_SIZE = 9;
const LADDER_HEIGHT = 5;
const CYCLE_STEP_LIMIT = 1200;
const THREE_SEATS = 3;
const FOUR_SEATS = 4;
const MAXIMUM_DECKS = 3;
const WALL_LIMIT_MS = 120000;
const COMPLETE_TRIALS = 240;

function checkPress(before, after, action, events, label) {
	const count = (t) =>
		t.seats.reduce((total, { id }) => total + t.zones["hand:" + id].length, 0);
	const delta = count(after) - count(before);
	// a Collect card stays in the hand while it is asked and leaves it on Continue after a right answer
	const collectGivesUp =
		action.type === "next" &&
		before.collect &&
		before.results.at(-1)?.outcome === "right";
	const expected =
		action.type === "draw"
			? 1
			: ["play", "choose", "remove"].includes(action.type) && !before.collect
				? -1
				: collectGivesUp
					? -1
					: 0;
	assert.equal(delta, expected, label + " cards in hands");
	if (["play", "choose"].includes(action.type) && !before.collect) {
		assert.equal(after.question.placeId, action.id, label);
		assert.equal(after.zones.pile.at(-1), action.id, label);
		assert.equal(after.question.owner, "pile", label);
		const order = events.map((e) => e.type);
		assert.ok(
			order.indexOf("played") >= 0 &&
				order.indexOf("played") < order.indexOf("questionOpened"),
			label,
		);
	}
	if (action.type === "draw") {
		assert.equal(after.answerLeftMs, null, label);
		assert.equal(events.filter((e) => e.type === "drew").length, 1, label);
		assert.ok(!events.some((e) => e.type === "questionOpened"), label);
	}
	if (!after.endReason && after.phase === "owing")
		assert.ok(
			after.zones.deck.length && after.owed[after.turnSeat].length,
			label,
		);
}

function playCycle({ id, decks, size, policy, seed }) {
	const records =
		id === "collect"
			? cards.filter((_, i) => i % SHORT_POOL_STRIDE < 2)
			: id === "ladder"
				? ladderCards.slice(0, SHORT_DECK_SIZE)
				: lastCardCards.slice(0, SHORT_DECK_SIZE);
	const match = game(id, size, LADDER_HEIGHT, records, seed, { decks });
	assert.equal(match.table.rules.game.deckRebuildLimit, decks);
	const total = Object.keys(match.table.cardPlaces).length;
	for (
		let step = 0;
		step < CYCLE_STEP_LIMIT && !match.table.endReason;
		step++
	) {
		const t = match.table,
			label = [id, decks, size, policy, seed, t.phase, step].join(" ");
		const owned = Object.values(t.zones).flat();
		assert.equal(owned.length, total, label);
		assert.equal(new Set(owned).size, total, label);
		assert.ok(match.engine.isCheckpointValid(t), label);
		if (t.phase === "question" && policy === "late") {
			const clock = match.actions("clock")[0];
			match.press(clock, t.runningSince + t.answerLeftMs);
			checkPress(t, match.table, clock, match.events, label);
			continue;
		}
		const actionType = {
			ready: "play",
			owing: "draw",
			question: "show",
			shown: "mark",
			judged: "next",
			suit: "nameSuit",
			remove: "remove",
		}[t.phase];
		let actions = match.actions(actionType);
		if (t.phase === "choose")
			actions = [
				...match.actions("choose"),
				...match.actions("play"),
				...match.actions("draw"),
			];
		const outcome =
			policy === "mixed" ? (t.completedTurns % 2 ? "wrong" : "right") : policy;
		const action =
			actions.find((a) => a.type === "mark" && a.outcome === outcome) ??
			actions[0];
		const drawn = action.type === "draw" && !t.collect ? t.zones.deck[0] : null;
		const attempts = new Map();
		if (drawn) {
			for (const id of Object.keys(t.ledger.questions)) attempts.set(id, 0);
			for (const id of [
				...Object.values(t.cardQuestions),
				...t.ledger.attempts.map((row) => row.questionId),
			])
				attempts.set(id, attempts.get(id) + 1);
		}
		match.press(action);
		checkPress(t, match.table, action, match.events, label);
		if (drawn) {
			const question = match.table.cardQuestions[drawn];
			assert.equal(
				attempts.get(question),
				Math.min(...attempts.values()),
				label + " least-used binding",
			);
		}
	}
	const finalOwnership = Object.values(match.table.zones).flat().toSorted();
	assert.deepEqual(
		finalOwnership,
		Object.keys(match.table.cardPlaces).sort(),
		[id, decks, size, policy, seed].join("/"),
	);
	return match.table;
}

describe("Seeded table cycles", () => {
	it("conserves every card and validates each resting step through the finishing round", () => {
		const start = performance.now();
		const lengths = [];
		let ended = 0,
			guarded = 0;
		for (const id of ["last-card", "ladder", "collect"]) {
			for (const size of id === "ladder"
				? [1, 2, THREE_SEATS, FOUR_SEATS]
				: [2, THREE_SEATS, FOUR_SEATS])
				for (const policy of ["right", "wrong", "mixed", "late"])
					for (const seed of [0, 1]) {
						for (const decks of [1, 2, MAXIMUM_DECKS]) {
							const table = playCycle({ id, decks, size, policy, seed });
							if (table.endReason) ended++;
							else guarded++;
							if (id === "collect")
								lengths.push(
									[
										decks,
										size,
										policy,
										seed,
										table.completedTurns,
										table.endReason ?? "guard",
									].join("/"),
								);
						}
					}
		}
		console.log(
			"Engine lane: " +
				ended +
				" ended, " +
				guarded +
				" guarded. Collect turns: " +
				lengths.join(", "),
		);
		assert.ok(
			performance.now() - start < WALL_LIMIT_MS,
			"the engine lane must finish in under 120 seconds",
		);
		assert.equal(ended, COMPLETE_TRIALS);
		assert.equal(guarded, 0, "every game must finish within the step guard");
	});
});
