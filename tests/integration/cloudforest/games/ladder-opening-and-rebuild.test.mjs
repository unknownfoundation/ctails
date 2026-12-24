// Ladder rules driven through accepted actions. (part 1)
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { requireDeckSupply } from "../../../../src/cloudforest/features/table/engine/deck/card-deck.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { card } from "../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	defaultLengthOf,
	makeDeck,
	offerFor,
} from "../../../fixtures/cloudforest/board-game-position.mjs";

import {
	OPENING_HAND_SIZE,
	SEAT,
	TOP,
	start,
	mixed,
	hand,
	choice,
	play,
	action,
} from "../../../fixtures/cloudforest/game-ladder-fixture.mjs";
import { compareAsText } from "../../../support/compare-as-text.mjs";

const secondAreaHardQuestions = () => [
	card("b-hard-1", { area: "two", band: "ace", rests_on: ["contested"] }),
	card("b-hard-2", { area: "two", band: "ace" }),
];

startPageInputs();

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

it("restoring a judged ace preserves its move and rejects a changed rung", async () => {
	const position = mixed({ count: TOP });
	play({ position, kind: "jack" });
	play({ position, kind: "ace", verdict: "right", next: false });
	const { table: paused } = await position.loadPlayCheckpoint();
	assert.deepEqual(paused?.covers, ["pause"]);
	assert.equal(paused.ladder.rungs[SEAT], TOP);
	const changed = structuredClone(position.table);
	changed.ladder.rungs[SEAT]--;
	assert.equal((await position.loadPlayCheckpoint(changed)).table, null);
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
	requireDeckSupply(t, ladder, {
		random: () => 0,
		applyEvent: () => undefined,
	});
	assert.deepEqual(
		t.zones.deck.toSorted(compareAsText),
		gathered.toSorted(compareAsText),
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
		"a terminal reason",
		(table) => {
			table.endReason = "top";
		},
	],
	[
		"an invalid visibility flag",
		(table) => {
			table.visible = null;
		},
	],
	[
		"a fractional revision",
		(table) => {
			table.revision = 1.5;
		},
	],
	[
		"a negative seed",
		(table) => {
			table.seed = -1;
		},
	],
	[
		"a seed outside the draw stream",
		(table) => {
			table.seed = 2 ** 32;
		},
	],
	[
		"an unknown phase",
		(table) => {
			table.phase = "waiting";
		},
	],
	[
		"an absent seat list",
		(table) => {
			table.seats = null;
		},
	],
	[
		"a repeated seat ID",
		(table) => {
			table.seats[1].id = table.seats[0].id;
		},
	],
	[
		"a shared seat slot",
		(table) => {
			table.seats[1].slots = table.seats[0].slots;
		},
	],
	[
		"a shared portrait",
		(table) => {
			table.seats[1].animals = table.seats[0].animals;
		},
	],
	[
		"an empty seat slot list",
		(table) => {
			table.seats[0].slots = [];
		},
	],
	[
		"an unoccupied acting seat",
		(table) => {
			table.turnSeat = "seat-other";
		},
	],
	[
		"an unknown cover",
		(table) => {
			table.covers = ["unknown"];
		},
	],
	[
		"a repeated cover",
		(table) => {
			table.covers = ["pause", "pause"];
		},
	],
	[
		"an unordered stock value",
		(table) => {
			table.zones.deck = {};
		},
	],
	[
		"an area outside the deck",
		(table) => {
			table.areas = ["elsewhere"];
		},
	],
	[
		"a repeated area",
		(table) => {
			table.areas = ["one", "one"];
		},
	],
	[
		"a name on an unoccupied seat",
		(table) => {
			table.playerNames = { "seat-other": "Willow" };
		},
	],
	[
		"a negative turn time",
		(table) => {
			table.seatTimes[SEAT] = -1;
		},
	],
	[
		"a checkpoint ahead of the game clock",
		(table) => {
			table.checkpointMs = 1;
		},
	],
	[
		"a negative running time",
		(table) => {
			table.activeMs = -1;
		},
	],
	[
		"an answer timer outside the offered choices",
		(table) => {
			table.answerMs = 180_001;
		},
	],
	[
		"a live timer in choose",
		(table) => {
			table.answerLeftMs = 1;
		},
	],
	[
		"a timer threshold outside the rules",
		(table) => {
			table.signalsSent = [123];
		},
	],
	[
		"a changed rule inside the saved table",
		(table) => {
			table.rules.game.aceWeight++;
		},
	],
]) {
	it(`refuses a current position with ${name}`, () => {
		const position = mixed({ seats: 2 });
		assert.equal(position.engine.isCheckpointValid(position.table), true);
		const changed = structuredClone(position.table);
		damage(changed);
		let accepted;
		assert.doesNotThrow(() => {
			accepted = position.engine.isCheckpointValid(changed);
		});
		assert.equal(accepted, false);
	});
}

for (const phase of ["choose", "question", "shown", "judged"]) {
	it(
		"accepts a live " +
			phase +
			" checkpoint and refuses a place in the wrong zone",
		async () => {
			const position = mixed({ way: "aloud" });
			if (phase !== "choose") position.act("play");
			if (phase === "shown" || phase === "judged") position.act("show");
			if (phase === "judged") position.act("mark", { outcome: "right" });
			assert.equal(position.table.phase, phase);
			const valid = await position.loadPlayCheckpoint();
			assert.equal(valid.table?.phase, phase);
			const damaged = structuredClone(position.table);
			if (phase === "choose") damaged.zones.pile.push(hand(damaged).pop());
			else {
				const owner = damaged.question.owner;
				damaged.zones[owner].pop();
				damaged.zones.deck.push(damaged.question.placeId);
				damaged.question.owner = "deck";
			}
			assert.equal(position.engine.isCheckpointValid(damaged), false);
		},
	);
}
