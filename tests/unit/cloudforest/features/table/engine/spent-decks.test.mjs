// Spent last decks rank Ladder and Collect by their own scores.
import {
	playCollectToDraw,
	prepareCollectListBeforeDraw,
} from "../../../../../fixtures/cloudforest/collect-finishing-fixture.mjs";

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	game,
	hand,
} from "../../../../../fixtures/cloudforest/sheet-table.mjs";

it("Ladder's spent last deck ends at the next required draw and ranks the seats by rung", () => {
	const match = game({
		id: "ladder",
		seats: 2,
		length: 10,
		seed: 3,
		options: { decks: 1 },
	});
	const actor = match.table.turnSeat;
	const second = match.table.seats.find(({ id }) => id !== actor).id;
	for (const [kind, outcome] of [
		["number", "wrong"],
		["number", "right"],
		["number", "wrong"],
		["number", "right"],
		["ace", "right"],
		["number", "right"],
	]) {
		match.press(
			match
				.actions("play")
				.find(({ id }) => match.table.cardPlaces[id].kind === kind),
		);
		match.answer(outcome);
		match.choose("next");
	}
	const removed = hand(match.table, second).splice(0);
	match.table.zones.pile.push(...match.table.zones.deck.splice(0), ...removed);
	for (const id of removed) delete match.table.cardQuestions[id];
	assert.equal(match.engine.isCheckpointValid(match.table), true);
	match.press(
		match
			.actions("play")
			.find(({ id }) => match.table.cardPlaces[id].kind === "ace"),
	);
	match.answer("right");
	match.choose("next");
	assert.equal(match.table.endReason, "decks-spent");
	assert.deepEqual(
		match.table.report.places.map(({ seat, keys, rightAnswers }) => [
			seat,
			keys,
			rightAnswers,
		]),
		[
			[actor, [6], 2],
			[second, [3], 3],
		],
	);
});

it("Collect ends with entries-filled standings when the last draw is spent without filling a list", () => {
	const match = game({ id: "collect", seats: 2, options: { decks: 1 } });
	const actor = match.table.turnSeat;
	const opponent = match.table.seats.find(({ id }) => id !== actor).id;
	const deckBefore = match.table.zones.deck;
	const aims = new Set(match.table.collect.aims[actor]);
	const spares = deckBefore.filter(
		(id) =>
			!aims.has(match.table.cardPlaces[id].service) &&
			match.table.cardPlaces[id].kind !== "joker",
	);
	for (let turn = 0; turn < 6; turn++) {
		const index = deckBefore.indexOf(spares[turn]);
		assert.ok(index >= 0);
		[deckBefore[turn], deckBefore[index]] = [
			deckBefore[index],
			deckBefore[turn],
		];
	}
	for (let turn = 0; turn < 3; turn++) {
		match.playCard();
		match.answer("wrong");
		match.choose("next");
		match.playCard();
		match.answer("right");
		match.choose("next");
		match.choose("draw");
	}
	assert.equal(match.table.turnSeat, actor);
	assert.equal(match.table.answerCounts[opponent].rightAnswers, 3);
	const { list, deck, listed } = prepareCollectListBeforeDraw(match.table);
	// Keep an incomplete list and spend the deck on a service outside it.
	const unused = deck.findIndex(
		(id) =>
			!list.includes(match.table.cardPlaces[id].service) &&
			match.table.cardPlaces[id].kind !== "joker",
	);
	assert.ok(unused >= 0);
	[deck[0], deck[unused]] = [deck[unused], deck[0]];
	match.table.zones.pile.push(...deck.splice(1));
	playCollectToDraw(match, listed);
	match.choose("draw");
	assert.equal(match.table.endReason, "decks-spent");
	assert.equal(match.table.report.places[0].seat, actor);
	assert.ok(
		match.table.report.places[0].keys[0] >
			match.table.report.places.find((row) => row.seat === opponent).keys[0],
	);
});
