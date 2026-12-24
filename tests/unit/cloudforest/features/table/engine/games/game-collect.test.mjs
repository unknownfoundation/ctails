// Collect, from its rules: a seat plays a card it does not need from its hand and answers it. A right answer sends the card
// to the pile and the seat presses the deck for its top card; a wrong or late answer keeps the card for another question.
// A seat finishes when its hand fills its list of different services; a joker fills any one missing place.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import {
	collectGame as collect,
	calculateCollectProgress as collectProgress,
	buildCollectStandings as collectStandings,
} from "../../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	playCollectToDraw,
	prepareCollectListBeforeDraw,
} from "../../../../../../fixtures/cloudforest/collect-finishing-fixture.mjs";
import {
	game,
	playAndAnswer,
} from "../../../../../../fixtures/cloudforest/game-collect-fixture.mjs";
import { tableSceneFor } from "../../../../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	hand,
	game as sheetGame,
} from "../../../../../../fixtures/cloudforest/sheet-table.mjs";

it("admits a question about another service and a place without a service", () => {
	assert.equal(
		collect.acceptsQuestion({ service: "fir" }, { service: "birch" }),
		true,
	);
	assert.equal(
		collect.acceptsQuestion({ service: "fir" }, { service: "fir" }),
		false,
	);
	assert.equal(collect.acceptsQuestion({}, {}), true);
});

it("offers the mover every card of its own hand to play, and no other source", () => {
	const match = game();
	const { table } = match;
	// the covers and the clock are the table's own; of the game's actions, only plays are offered
	const covers = new Set(["pause", "hide", "sleep", "clock"]);
	assert.deepEqual(
		match
			.actions()
			.map((action) => action.type)
			.filter((type) => !covers.has(type)),
		Array(6).fill("play"),
	);
	assert.deepEqual(
		match
			.actions("play")
			.map((action) => action.id)
			.sort(),
		[...hand(table, table.turnSeat)].sort(calculateTextOrder),
	);
});

it("only offers cards that can be given up without reducing filled list places", () => {
	const match = game();
	const { table } = match;
	const seat = table.turnSeat;
	const held = hand(table, seat);
	const deck = table.zones.deck;
	const service = table.collect.aims[seat][0];
	const needed = deck.find((id) => table.cardPlaces[id].service === service);
	const spare = held[0];
	deck[deck.indexOf(needed)] = spare;
	held[0] = needed;
	assert.equal(match.engine.isCheckpointValid(table), true);
	assert.deepEqual(
		match.actions("play").map(({ id }) => id),
		held.slice(1),
	);
	match.move("play", { id: held[1] });
	assert.equal(match.table.question.placeId, held[1]);
});

it("offers both copies of a service whose list place is already filled", () => {
	const match = game({ seed: 0 });
	for (const id of ["place-1", "place-0", "place-2", "place-3", "place-4"]) {
		match.move("play", { id });
		match.answer("right");
		match.move("next");
		match.move("draw");
	}
	const { table } = match;
	assert.equal(table.phase, "ready");
	assert.equal(table.turnSeat, "seat-1");
	assert.ok(table.collect.aims["seat-1"].includes("pine"));
	assert.equal(table.cardPlaces["place-11"].service, "pine");
	assert.equal(table.cardPlaces["place-15"].service, "pine");
	assert.equal(match.engine.isCheckpointValid(table), true);
	assert.deepEqual(
		match.actions("play").map(({ id }) => id),
		["place-9", "place-10", "place-12", "place-13", "place-11", "place-15"],
	);
	match.move("play", { id: "place-11" });
	assert.equal(match.table.question.placeId, "place-11");
});

it("keeps a played card in the hand while its question about another service is open", () => {
	const match = game();
	const readTableTurnSeat = match.table.turnSeat;
	const [first] = match.actions("play");
	match.move("play", { id: first.id });
	const { table } = match;
	assert.ok(hand(table, readTableTurnSeat).includes(first.id));
	assert.equal(table.question.placeId, first.id);
	const asked = table.ledger.questions[table.question.id];
	assert.notEqual(asked.service, table.cardPlaces[first.id].service);
});

it("sends a card answered right to the pile, owes the deck's top with the arrow and the light on the deck, then passes the turn", () => {
	const match = game();
	const readTableTurnSeat = match.table.turnSeat;
	const top = match.table.zones.deck[0];
	const played = playAndAnswer(match, "right");
	let { table } = match;
	assert.equal(table.phase, "owing");
	assert.ok(!hand(table, readTableTurnSeat).includes(played));
	assert.equal(table.zones.pile.at(-1), played);
	assert.ok(!hand(table, readTableTurnSeat).includes(top));
	assert.equal(match.engine.isCheckpointValid(table), true);
	assert.equal(
		hand(table, readTableTurnSeat).length,
		table.rules.game.handSize - 1,
	);
	assert.deepEqual(
		match.actions().filter((action) => action.type === "draw").length,
		1,
	);
	const scene = tableSceneFor(
		table,
		match.engine.listLegalActions(table),
		match.events,
	);
	assert.equal(scene.deckArrow, true);
	assert.equal(scene.lights.deck, true);
	match.move("draw");
	table = match.table;
	assert.ok(hand(table, readTableTurnSeat).includes(top));
	assert.equal(
		hand(table, readTableTurnSeat).length,
		table.rules.game.handSize,
	);
	assert.notEqual(table.turnSeat, readTableTurnSeat);
	assert.equal(hand(table, readTableTurnSeat).at(-1), top);
	assert.equal(match.engine.isCheckpointValid(table), true);
});

for (const outcome of ["wrong", "late"]) {
	it(
		"keeps a card answered " +
			outcome +
			" in the hand, burns the deck's top so the decks still run out, and passes the turn",
		() => {
			const match = game();
			const readTableTurnSeat = match.table.turnSeat;
			const [top, ...rest] = match.table.zones.deck;
			const held = [...hand(match.table, readTableTurnSeat)];
			const played = playAndAnswer(match, outcome);
			const { table } = match;
			assert.ok(hand(table, readTableTurnSeat).includes(played));
			assert.deepEqual(hand(table, readTableTurnSeat), held);
			assert.deepEqual(table.zones.deck, rest);
			assert.deepEqual(table.zones.pile, [top]);
			assert.ok(
				match.events.some(
					(event) => event.type === "discarded" && event.id === top,
				),
			);
			assert.equal(match.engine.isCheckpointValid(table), true);
			assert.notEqual(table.turnSeat, readTableTurnSeat);
		},
	);
}

it("asks another question when a missed card is played again", () => {
	const match = game({ size: 2 });
	const readTableTurnSeat = match.table.turnSeat;
	const [first] = match.actions("play");
	match.move("play", { id: first.id });
	const asked = match.table.question.id;
	match.answer("wrong");
	match.move("next");
	const other = match.actions("play")[0];
	match.move("play", { id: other.id });
	match.answer("wrong");
	match.move("next");
	assert.equal(match.table.turnSeat, readTableTurnSeat);
	match.move("play", { id: first.id });
	assert.notEqual(match.table.question.id, asked);
});

it("lets a joker fill any one missing place, and only one", () => {
	const joker = { kind: "joker" };
	assert.deepEqual(
		collectProgress(["a", "b", "c"], [{ service: "a" }, joker]),
		[true, true, false],
	);
	assert.deepEqual(
		collectProgress(["a", "b", "c"], [joker, joker, { service: "c" }]),
		[true, true, true],
	);
	assert.deepEqual(collectProgress(["a", "b", "c"], [{ service: "x" }]), [
		false,
		false,
		false,
	]);
});

it("finishes the seat whose drawn card fills its list, lets the seats before the starter's next turn play, then ranks by places filled and right answers", () => {
	const match = game({ size: 3 });
	const { table } = match;
	const readTableTurnSeat = table.turnSeat;
	const list = table.collect.aims[readTableTurnSeat];
	// the mover lacks one service and the deck's top fills that place
	const held = hand(table, readTableTurnSeat);
	const missing = list[4];
	held.slice(0, 4).forEach((id, index) => {
		table.cardPlaces[id] = {
			...table.cardPlaces[id],
			service: list[index],
			kind: "number",
		};
	});
	for (const id of held.slice(4)) {
		table.cardPlaces[id] = {
			...table.cardPlaces[id],
			service: "pine",
			kind: "number",
		};
	}
	const top = table.zones.deck[0];
	table.cardPlaces[top] = {
		...table.cardPlaces[top],
		service: missing,
		kind: "number",
	};
	match.move("play", { id: held[4] });
	match.answer("right");
	match.move("next");
	match.move("draw");
	assert.deepEqual(match.table.finishingRound.reached, [readTableTurnSeat]);
	while (!match.table.endReason) playAndAnswer(match, "wrong");
	assert.equal(match.table.endReason, "list-met");
	const report = match.table.report.places;
	assert.equal(report.find((row) => row.seat === readTableTurnSeat).place, 1);
	const standings = collectStandings(match.table);
	assert.equal(
		standings.find((row) => row.seat === readTableTurnSeat).keys[0],
		list.length,
	);
});

for (const outcome of ["right", "wrong"]) {
	it(
		"ends at a table that always answers " +
			outcome +
			", by its expected ending reason",
		() => {
			const match = game({ size: 2 });
			let turns = 0;
			while (!match.table.endReason && turns < 2000) {
				if (match.table.phase === "owing") match.move("draw");
				else playAndAnswer(match, outcome);
				turns++;
			}
			// a table that never answers right fills no list, so only the decks can end it
			if (outcome === "wrong")
				assert.equal(match.table.endReason, "decks-spent");
			else assert.equal(match.table.endReason, "list-met");
			assert.equal(match.table.report.places.length, 2);
		},
	);
}

describe("The Collect draw after a right answer", () => {
	it("the card answered right goes into the rebuilt deck after the last deck card leaves, and the turn passes", () => {
		const match = sheetGame({ id: "collect", seats: 3 });
		const { zones } = match.table;
		zones.pile.push(...zones.deck.splice(1));
		const top = zones.deck[0];
		const readTableTurnSeat = match.table.turnSeat;
		const played = match.actions("play")[0];
		match.press(played);
		match.answer("right");
		match.choose("next");
		match.choose("draw");
		const table = match.table;
		assert.notEqual(table.turnSeat, readTableTurnSeat);
		assert.equal(table.rebuilds, 1);
		assert.ok(table.zones.deck.includes(played.id));
		assert.deepEqual(table.zones.pile, []);
		assert.ok(table.zones[`hand:${readTableTurnSeat}`].includes(top));
		assert.equal(match.engine.isCheckpointValid(table), true);
	});
});

it("Collect passes a winning turn at once to the first remaining seat of the finishing round", () => {
	const match = sheetGame({ id: "collect", seats: 4 });
	const table = match.table,
		readTableTurnSeat = table.turnSeat;
	const ids = table.seats.map((s) => s.id);
	const start = ids.indexOf(readTableTurnSeat);
	const order = [...ids.slice(start), ...ids.slice(0, start)];
	const { list, deck, listed } = prepareCollectListBeforeDraw(table);
	const finalService = deck.findIndex(
		(id) => table.cardPlaces[id].service === list.at(-1),
	);
	[deck[0], deck[finalService]] = [deck[finalService], deck[0]];
	playCollectToDraw(match, listed);
	match.choose("draw");
	const passed = match.table;
	assert.equal(passed.turnSeat, order[1]);
	assert.deepEqual(passed.finishingRound, {
		reached: [readTableTurnSeat],
		toPlay: order.slice(1),
	});
	assert.equal(match.engine.isCheckpointValid(passed), true);
});
