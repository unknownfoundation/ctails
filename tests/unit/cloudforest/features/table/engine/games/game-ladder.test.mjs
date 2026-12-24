import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { ladderGame as ladder } from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	defaultLengthOf,
	makeDeck,
	offerFor,
} from "../../../../../../fixtures/cloudforest/board-game-position.mjs";
import {
	HEIGHTS,
	OPENING_HAND_SIZE,
	ANSWER_TIME,
	BASE,
	SEAT,
	TOP,
	WEIGHTS,
	start,
	mixed,
	hand,
	play,
	action,
} from "../../../../../../fixtures/cloudforest/game-ladder-fixture.mjs";

startPageInputs();

for (const seats of [1, 2, 3, 4]) {
	it(`offers five, ten and fifteen rungs for ${seats} seats`, () => {
		const offer = offerFor({ game: ladder, cards: makeDeck(80), seats });
		assert.deepEqual(offer.counts, HEIGHTS);
		assert.equal(defaultLengthOf("ladder", offer)?.unit, "rungs");
	});
}

it("opens all four seats at the base and deals in seeded clockwise order", () => {
	const { table, events } = start({ seats: 4 });
	assert.deepEqual(table.ladder.rungs, {
		"seat-0": BASE,
		"seat-1": BASE,
		"seat-2": BASE,
		"seat-3": BASE,
	});
	assert.equal(table.starter, "seat-3");
	const receipts = events.filter((event) => event.type === "cardDealt");
	assert.equal(receipts.length, 4 * OPENING_HAND_SIZE);
	assert.deepEqual(
		receipts.slice(0, 4).map((event) => event.seat),
		["seat-3", "seat-0", "seat-1", "seat-2"],
	);
});

for (const order of [
	["seat-1", "seat-0"],
	["seat-2", "seat-0", "seat-1"],
	["seat-3", "seat-0", "seat-1", "seat-2"],
]) {
	it(
		"passes clockwise for " +
			order.length +
			" seats regardless of starter advance",
		() => {
			const position = start({
				seats: order.length,
				sharedChanges: { starterAdvance: 2 },
			});
			const actors = [];
			const valid = [];
			for (const _seat of order) {
				actors.push(position.table.turnSeat);
				position.answer("wrong");
				valid.push(position.engine.isCheckpointValid(position.table));
				position.act("next");
			}
			assert.deepEqual(actors, order);
			assert.deepEqual(
				valid,
				order.map(() => true),
			);
			assert.equal(position.table.turnSeat, order[0]);
		},
	);
}

it("offers End game in every pause, whatever made the game stop", () => {
	const position = start({ seed: 36102, random: buildSeededRandom });
	for (const covers of [
		["pause"],
		["away"],
		["sleep"],
		["pause", "away"],
		["pause", "sleep"],
	]) {
		const table = {
			...structuredClone(position.table),
			covers,
			runningSince: null,
			visible: !covers.includes("away"),
		};
		assert.ok(
			position.engine
				.listLegalActions(table)
				.some(({ type }) => type === "abandon"),
			covers.join("+"),
		);
	}
});

for (const [field, change, valid] of [
	[
		"nonnegative draw counter",
		(t) => {
			t.takenThisTurn++;
		},
		true,
	],
	[
		"negative draw counter",
		(t) => {
			t.takenThisTurn = -1;
		},
		false,
	],
	["deck order", (t) => t.zones.deck.reverse(), true],
	[
		"retired reserve",
		(t) => {
			t.zones.reserve = [];
		},
		false,
	],
	["hand order", (t) => hand(t).reverse(), true],
	[
		"opening hand without its binding",
		(t) => {
			t.zones.deck.push(hand(t).pop());
		},
		false,
	],
]) {
	it(`restores by invariants alone after a change to ${field}`, async () => {
		const position = start({ seed: 36102, random: buildSeededRandom });
		assert.deepEqual((await position.loadPlayCheckpoint()).table?.covers, [
			"pause",
		]);
		const changed = structuredClone(position.table);
		change(changed);
		const restored = await position.loadPlayCheckpoint(changed);
		assert.equal(Boolean(restored.table), valid);
		if (valid) {
			assert.deepEqual(restored.table.zones, changed.zones);
			assert.equal(restored.table.takenThisTurn, changed.takenThisTurn);
		}
		assert.deepEqual(restored.events, []);
	});
}

it("restores the ordered hand and next draw after a refill", async () => {
	const position = mixed();
	for (let played = 0; played < OPENING_HAND_SIZE; played++) {
		position.answer("wrong");
		position.act("next");
	}
	// A missing fit requires a deck press.
	position.act("draw");
	const restored = await position.loadPlayCheckpoint();
	assert.deepEqual(restored.events, []);
	assert.equal(restored.table.takenThisTurn, 1);
	const resumed = action(position, restored.table, "resume").table;
	const direct = position.actions("play")[0];
	const continued = action(position, resumed, "play").table;
	assert.equal(continued.question.placeId, direct.id);
	const damaged = structuredClone(position.table);
	damaged.takenThisTurn = -1;
	const rejected = await position.loadPlayCheckpoint(damaged);
	assert.equal(rejected.table?.tableId ?? null, null);
	assert.deepEqual(rejected.events, []);
});

it("the final report lists Ladder misses in play order", () => {
	const position = start({ count: TOP, seats: 2 });
	const first = position.table.turnSeat;
	position.answer("wrong");
	position.act("next");
	const second = position.table.turnSeat;
	position.answer("wrong");
	position.act("next");
	while (!position.table.report) {
		position.answer();
		if (!position.table.report) position.act("next");
	}

	assert.deepEqual(
		position.table.report.misses.map(({ seat }) => seat),
		[first, second],
	);
});

it("each height gives the same six-card opening hands for the same seed", () => {
	const tables = HEIGHTS.map((count) => start({ count, seats: 4 }).table);
	for (const table of tables)
		assert.equal(hand(table).length, OPENING_HAND_SIZE);
	assert.deepEqual(
		tables.map((table) => table.zones),
		HEIGHTS.map(() => tables[0].zones),
	);
});

for (const [kind, value] of Object.entries(WEIGHTS)) {
	it(`a right ${kind} moves up ${value}`, () => {
		const position = mixed();
		play({ position, kind, verdict: "right", next: false });
		assert.equal(position.table.ladder.rungs[SEAT], value);
		assert.deepEqual(position.table.answerCounts[SEAT], {
			rightAnswers: 1,
			missedAnswers: 0,
		});
	});
	it(`a missed ${kind} moves down ${value}`, () => {
		const position = mixed();
		play({ position, kind: "ace" });
		play({ position, kind, verdict: "wrong", next: false });
		assert.equal(position.table.ladder.rungs[SEAT], 3 - value);
		assert.equal(position.table.results.at(-1).delta, -value);
	});
}

for (const outcome of ["wrong", "late"]) {
	it(`a ${outcome} ace stops at the base`, () => {
		const position = start();
		play({ position, kind: "number" });
		play({ position, kind: "ace", verdict: outcome, next: false });
		assert.equal(position.table.ladder.rungs[SEAT], BASE);
		assert.equal(position.table.results.at(-1).outcome, outcome);
		assert.deepEqual(position.table.answerCounts[SEAT], {
			rightAnswers: 1,
			missedAnswers: 1,
		});
	});
}

for (const [prior, weight] of [
	["jack", 2],
	["ace", 3],
]) {
	it(`an ace from rung ${weight} reaches the top and wins on Continue`, () => {
		const position = mixed({ count: TOP });
		play({ position, kind: prior });
		play({ position, kind: "ace", verdict: "right", next: false });
		assert.equal(position.table.ladder.rungs[SEAT], TOP);
		assert.equal(position.table.results.at(-1).delta, TOP - weight);
		assert.equal(position.table.phase, "judged");
		position.act("next");
		assert.equal(position.table.report?.reason, "top");
		assert.equal(position.table.report.places[0].place, 1);
		assert.deepEqual(position.engine.listLegalActions(position.table), []);
	});
}

it("a surplus of hard questions gives aces, no joker or court action", () => {
	const position = start();
	const physical = Object.values(position.table.cardPlaces ?? {});
	assert.ok(physical.filter(({ kind }) => kind === "ace").length > 1);
	assert.equal(
		physical.some(({ kind }) => kind === "joker"),
		false,
	);
});

for (const kind of ["jack", "queen", "king", "ace"]) {
	it(`a right ${kind} gives Ladder no special action`, () => {
		const position = mixed();
		play({ position, kind, verdict: "right", next: false });
		assert.deepEqual(
			position.actions("next").map(({ type }) => type),
			["next"],
		);
		position.act("next");
		assert.deepEqual(
			position.events.map(({ type }) => type),
			["turnOpened"],
		);
	});
}

for (const outcome of ["right", "wrong", "late"]) {
	it(`a ${outcome} verdict spends the last card in hand`, () => {
		const position = start();
		for (let played = 1; played < OPENING_HAND_SIZE; played++) {
			position.answer("wrong");
			position.act("next");
		}
		assert.equal(hand(position.table).length, 1);
		const id = hand(position.table)[0];
		if (outcome === "late") {
			position.act("play", { id });
			position.act("clock", {}, ANSWER_TIME);
		} else position.answer(outcome, { id });
		assert.deepEqual(hand(position.table), []);
		assert.equal(position.table.zones.pile.at(-1), id);
		assert.equal(position.table.zones.pile.length, OPENING_HAND_SIZE);
	});
}

it("an empty hand takes the top card on a deck press", () => {
	const position = start();
	for (let played = 1; played < OPENING_HAND_SIZE; played++) {
		position.answer("wrong");
		position.act("next");
	}
	position.answer("wrong");
	const top = position.table.zones.deck[0];
	position.act("next");
	assert.deepEqual(position.actions("draw"), [{ type: "draw", seat: SEAT }]);
	assert.deepEqual(hand(position.table), []);
	position.act("draw");
	assert.deepEqual(hand(position.table), [top]);
	assert.deepEqual(
		position.actions("play").map(({ id }) => id),
		[top],
	);
	assert.equal(position.table.takenThisTurn, 1);
	assert.deepEqual(
		position.events
			.filter((event) => event.type === "drew")
			.map((event) => event.id),
		[top],
	);
});

it("a deck press refills one card even when the last fresh question was right", () => {
	const position = mixed({
		count: 15,
		cards: makeDeck(6),
		ruleChanges: { numberWeight: 1, courtWeight: 1, aceWeight: 1 },
	});
	for (let played = 0; played < 6; played++) {
		position.answer(played === 5 ? "right" : "wrong");
		position.act("next");
	}
	position.act("draw");
	const draws = position.events
		.filter(({ type }) => type === "drew")
		.map(({ id }) => id);
	assert.equal(draws.length, 1);
	assert.deepEqual(hand(position.table), draws);
	assert.equal(position.table.takenThisTurn, 1);
	assert.equal(position.engine.isCheckpointValid(position.table), true);
});

it("equal rungs are placed by right answers, and seats equal on both share a place", () => {
	const { table } = start({ seats: 3 });
	const [a, b, c] = table.seats.map((row) => row.id);
	table.answerCounts[a].rightAnswers = 1;
	table.answerCounts[b].rightAnswers = 1;
	assert.deepEqual(ladder.rank(table), [
		{ place: 1, seats: [a, b], points: 0 },
		{ place: 3, seats: [c], points: 0 },
	]);
});

it("a solo seat keeps the next turn without replacing a card it can still play from its hand", () => {
	const position = start();
	const opening = hand(position.table);
	assert.equal(opening.length, OPENING_HAND_SIZE);
	assert.deepEqual(
		position.events.filter(({ type }) => type === "drew"),
		[],
	);
	const kept = opening.slice(1);
	position.answer("wrong");
	position.act("next");
	assert.equal(position.table.turnSeat, SEAT);
	assert.deepEqual(hand(position.table), kept);
	assert.equal(position.table.takenThisTurn, 0);
});

it("keeping or hiding captions preserves the deal, choices, verdict and following turn", () => {
	const enabled = start({ captionShown: true });
	const hidden = start({ captionShown: false });
	for (const position of [enabled, hidden]) {
		play({ position, kind: "ace" });
		play({ position, kind: "number", verdict: "wrong" });
	}
	assert.deepEqual(hidden.table, enabled.table);
	assert.deepEqual(hidden.events, enabled.events);
	assert.deepEqual(hidden.actions("play"), enabled.actions("play"));
});

it("the settled miss records the actual step and resulting rung for the owl", () => {
	const position = start();
	play({ position, kind: "number" });
	play({ position, kind: "ace", verdict: "wrong", next: false });
	assert.equal(position.table.results.at(-1).delta, -1);
	assert.equal(position.table.ladder.rungs[SEAT], BASE);
	assert.equal(position.table.results.at(-1).kind, "ace");
});

it("a drawn card plays in the same turn and restores with its question", async () => {
	const position = start({ cards: makeDeck(6) });
	for (let i = 0; i < OPENING_HAND_SIZE; i++) {
		position.answer("wrong");
		position.act("next");
	}
	const before = position.table,
		top = before.zones.deck[0];
	position.act("draw");
	assert.equal(position.table.turnSeat, before.turnSeat);
	assert.equal(position.table.completedTurns, before.completedTurns);
	assert.deepEqual(hand(position.table), [top]);
	assert.deepEqual(
		position.actions("play").map((a) => a.id),
		[top],
	);
	const { table } = await position.loadPlayCheckpoint();
	assert.deepEqual(table?.cardQuestions, position.table.cardQuestions);
	position.act("play", { id: top });
	assert.equal(position.table.question.id, table.cardQuestions[top]);
});

it("every completed turn has a settled verdict, including turns opened by a draw", () => {
	const position = start({ cards: makeDeck(12), seats: 2 });
	let turns = 0,
		draws = 0;
	while (!position.table.endReason) {
		if (position.actions("draw").length) {
			const before = position.table.completedTurns;
			position.act("draw");
			assert.equal(position.table.completedTurns, before);
			draws++;
		} else {
			position.answer("wrong");
			position.act("next");
			turns++;
		}
	}
	assert.ok(draws > 0);
	assert.equal(position.table.report.completedTurns, turns);
	assert.equal(
		position.table.report.places.reduce(
			(sum, row) => sum + row.missedAnswers,
			0,
		),
		turns,
	);
});

it("a rebuild count survives reload and a fresh table starts with the full deck allowance", async () => {
	const position = mixed({ seats: 2, ruleChanges: { deckRebuildLimit: 2 } });
	while (!position.table.rebuilds) {
		if (position.actions("draw").length) position.act("draw");
		else {
			position.answer("wrong");
			position.act("next");
		}
	}
	assert.equal((await position.loadPlayCheckpoint()).table?.rebuilds, 1);
	const fresh = mixed({ seats: 2, ruleChanges: { deckRebuildLimit: 2 } });
	assert.equal(fresh.table.rebuilds, 0);
	assert.equal(fresh.table.deckNote, undefined);
});

it("a solo seat draws after using every held card and never ends by supply", () => {
	const position = start({ cards: makeDeck(6) });
	for (let turn = 0; turn < 7; turn++) {
		// The game waits for a deck press when there is no play.
		while (position.actions("draw").length) position.act("draw");
		position.answer("wrong");
		position.act("next");
	}
	assert.equal(position.table.endReason, null);
	while (position.actions("draw").length) position.act("draw");
	assert.ok(position.actions("play").length);
	assert.equal(position.table.completedTurns, 7);
});
