// Ladder rules driven through accepted actions. (part 1)

import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateTextOrder } from "../../../../scripts/shared/repository/calculate-text-order.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { applyDeckSupply } from "../../../../src/cloudforest/features/table/engine/deck/card-deck.mjs";
import {
	defaultLengthOf,
	makeDeck,
	offerFor,
} from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	action,
	choice,
	hand,
	mixed,
	OPENING_HAND_SIZE,
	play,
	SEAT,
	start,
	TOP,
} from "../../../fixtures/cloudforest/game-ladder-fixture.mjs";
import { card } from "../../../fixtures/cloudforest/table-fixtures.mjs";

const secondAreaHardQuestions = () => [
	card("b-hard-1", { area: "two", band: "ace", rests_on: ["contested"] }),
	card("b-hard-2", { area: "two", band: "ace" }),
];

readPageInputs();

it("keeps all four suited aces with independent questions when two areas share evidence", () => {
	const cards = [
		card("a-low", { area: "one", band: "low", rests_on: ["contested"] }),
		card("a-middle", { area: "one", band: "middle" }),
		card("a-hard-1", { area: "one", band: "ace" }),
		card("a-hard-2", { area: "one", band: "ace" }),
		card("a-hard-3", { area: "one", band: "ace" }),
		card("b-low", { area: "two", band: "low" }),
		...secondAreaHardQuestions(),
	];
	const position = start({
		cards,
		areas: ["one", "two"],
		random: () => () => 0,
	});
	assert.ok(position.table);
	assert.equal(
		["a-low", "b-hard-1"].filter((id) =>
			Object.hasOwn(position.table.ledger.questions, id),
		).length,
		1,
	);
	const aces = Object.values(position.table.cardPlaces).filter(
		(place) => place.kind === "ace",
	);
	assert.equal(new Set(aces.map((targetCard) => targetCard.suit)).size, 4);
	assert.equal(position.engine.isCheckpointValid(position.table), true);
});

it("starts a two-area opening when local hard questions share evidence", () => {
	const cards = [
		...makeDeck(8).filter((record) => record.band !== "ace"),
		card("a-hard-1", { area: "one", band: "ace", rests_on: ["contested"] }),
		card("a-hard-2", { area: "one", band: "ace" }),
		...secondAreaHardQuestions(),
	];
	const position = start({ cards, areas: ["one", "two"] });
	assert.ok(position.table);
	const selected = Object.values(position.table.ledger.questions).flatMap(
		(question) => question.rests_on,
	);
	assert.equal(selected.filter((pointer) => pointer === "contested").length, 1);
	assert.ok(position.actions("play").length);
});

it("a new Ladder setup defaults to the middle height", () => {
	const offer = offerFor({ game: ladder, cards: makeDeck(80), seats: 1 });
	assert.deepEqual(defaultLengthOf("ladder", offer), {
		unit: "rungs",
		value: 10,
	});
});

it("the same Ladder engine admits physical places and maps a selected place to a bound question", () => {
	const position = start();
	const id = choice(position, "number");
	assert.ok(id);
	position.act("play", { id });
	assert.equal(position.table.question.placeId, id);
	assert.notEqual(position.table.question.id, id);
	assert.equal(position.table.ledger.attempts.at(-1).seat, SEAT);
});

it("restoring a judged ace preserves its move", async () => {
	const position = mixed({ count: TOP });
	play({ position, kind: "jack" });
	play({ position, kind: "ace", verdict: "right", next: false });
	const { table: paused } = await position.loadPlayCheckpoint();
	assert.deepEqual(paused?.covers, ["pause"]);
	assert.equal(paused.ladder.rungs[SEAT], TOP);
	const resumed = action(position, paused, "resume").table;
	const { table } = action(position, resumed, "next");
	assert.equal(table.report.completedTurns, 2);
	assert.equal(table.report.places[0].rightAnswers, 2);
});

it("a rebuild gathers the played cards even before the first question pass ends", () => {
	const position = start({ cards: makeDeck(60) });
	const t = position.table;
	const played = hand(t).splice(0);
	t.zones.pile.push(...played);
	for (const id of played) delete t.cardQuestions[id];
	const other = t.zones.deck.splice(0);
	t.zones.pile.push(...other);
	const gathered = [...t.zones.pile];
	applyDeckSupply(t, ladder, {
		random: () => 0,
		applyEvent: () => undefined,
	});
	assert.deepEqual(
		t.zones.deck.toSorted(calculateTextOrder),
		gathered.toSorted(calculateTextOrder),
	);
	assert.deepEqual(t.zones.pile, []);
	assert.equal(t.rebuilds, 1);
	assert.deepEqual(t.ledger.attempts, []);
});

it("a new physical card reuses a question after its pass and restores", async () => {
	const position = start({ cards: makeDeck(6) });
	for (let played = 0; played < OPENING_HAND_SIZE; played++) {
		position.answer("wrong");
		position.act("next");
	}
	// A missing fit requires a deck press.
	while (position.actions("draw").length) position.act("draw");
	const ids = position.table.ledger.attempts.map(
		({ questionId }) => questionId,
	);
	const firstReturn = position.actions("play")[0].id;
	assert.ok(!position.table.results.some((row) => row.placeId === firstReturn));
	position.answer("right");
	assert.ok(ids.includes(position.table.question.id));
	const restored = await position.loadPlayCheckpoint();
	assert.deepEqual(restored.events, []);
	assert.equal(restored.table.question.placeId, firstReturn);
	assert.deepEqual(restored.table.covers, ["pause"]);
});

for (const [name, damage] of [
	[
		"an obsolete version",
		(table) => {
			table.v = 9;
		},
	],
	[
		"a different deck",
		(table) => {
			table.fingerprint = "different deck";
		},
	],
	[
		"a different game",
		(table) => {
			table.game = "flash";
		},
	],
	[
		"an empty table ID",
		(table) => {
			table.tableId = "";
		},
	],
	[
		"a non-string table ID",
		(table) => {
			table.tableId = 10;
		},
	],
	[
		"a fractional revision",
		(table) => {
			table.revision = 1.5;
		},
	],
	[
		"an absent seat list",
		(table) => {
			table.seats = null;
		},
	],
	[
		"an unordered stock value",
		(table) => {
			table.zones.deck = {};
		},
	],
]) {
	it(`refuses a current position with ${name}`, async () => {
		const position = mixed({ seats: 2 });
		assert.equal(position.engine.isCheckpointValid(position.table), true);
		const changed = structuredClone(position.table);
		damage(changed);
		assert.equal((await position.loadPlayCheckpoint(changed)).table, null);
	});
}

for (const phase of ["choose", "question", "shown", "judged"]) {
	it(`accepts a live ${phase} checkpoint`, async () => {
		const position = mixed({ way: "aloud" });
		if (phase !== "choose") position.act("play");
		if (phase === "shown" || phase === "judged") position.act("show");
		if (phase === "judged") position.act("mark", { outcome: "right" });
		assert.equal(position.table.phase, phase);
		const valid = await position.loadPlayCheckpoint();
		assert.equal(valid.table?.phase, phase);
	});
}
