// Exercise the resting table through the same actions offered to a player.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { game, hand, ladderCards } from "./sheet-table.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { storeFixture } from "./fixtures.mjs";

describe("The deck games at the table", () => {
	for (const [id, size] of [
		["last-card", 56],
		["ladder", 52],
	]) {
		it(id + " deals each suited rank once and binds every hand card", () => {
			const { table } = game(id, 4, 5);
			const places = Object.values(table.cardPlaces);
			assert.equal(places.length, size);
			assert.equal(
				new Set(
					places
						.filter((card) => card.suit)
						.map((card) => card.rank + card.suit),
				).size,
				52,
			);
			const hands = table.seats.flatMap(({ id }) => hand(table, id));
			assert.deepEqual(Object.keys(table.cardQuestions).sort(), hands.sort());
			assert.equal(table.zones.deck.length, size - hands.length);
			assert.deepEqual(table.zones.pile, []);
			assert.equal(table.stock, undefined);
		});
	}

	it("a small pool binds complete passes at the deal and survives out-of-order plays", () => {
		const match = game("ladder", 4, 5, ladderCards.slice(0, 6));
		const bindings = Object.values(match.table.cardQuestions);
		for (const id of Object.keys(match.table.ledger.questions))
			assert.equal(bindings.filter((bound) => bound === id).length, 4);
		for (let turn = 0; turn < 20; turn++) {
			const choice = match.actions("play").at(-1);
			const bound = match.table.cardQuestions[choice.id];
			match.press(choice);
			assert.equal(match.table.question.id, bound);
			assert.equal(match.table.question.owner, "pile");
			assert.equal(match.table.zones.pile.at(-1), choice.id);
			for (const type of ["show", "mark", "next"]) {
				assert.ok(match.engine.validate(match.table), match.table.phase);
				match.press(
					match
						.actions(type)
						.find((action) => type !== "mark" || action.outcome === "wrong"),
				);
			}
		}
	});

	it("a Collect miss keeps the played card in the hand and burns the deck's top", () => {
		const match = game("collect", 2);
		const mover = match.table.turnSeat;
		const played = match.actions("play")[0];
		const [top, ...deck] = match.table.zones.deck;
		match.press(played);
		match.answer("wrong");
		match.choose("next");
		assert.deepEqual(match.table.zones.pile, [top]);
		assert.deepEqual(match.table.zones.deck, deck);
		assert.ok(
			match.events.some(
				(event) => event.type === "discarded" && event.id === top,
			),
		);
		assert.ok(hand(match.table, mover).includes(played.id));
		assert.notEqual(match.table.turnSeat, mover);
		assert.ok(match.engine.validate(match.table));
	});
	it("Collect sends a card answered right to the pile and takes the deck's top only on draw", () => {
		const match = game("collect", 2);
		const mover = match.table.turnSeat;
		const played = match.actions("play")[0];
		const top = match.table.zones.deck[0];
		match.press(played);
		match.answer("right");
		match.choose("next");
		assert.equal(match.table.phase, "owing");
		assert.equal(match.table.zones.pile.at(-1), played.id);
		assert.ok(!hand(match.table, mover).includes(top));
		assert.ok(match.engine.validate(match.table));
		match.choose("draw");
		// the draw is the turn's last step, so the turn passes at once
		assert.notEqual(match.table.turnSeat, mover);
		assert.equal(hand(match.table, mover).at(-1), top);
		assert.ok(match.engine.validate(match.table));
	});
	it("Last card ranks all finishers first and equal right-answer totals together", () => {
		const { table } = game("last-card", 4);
		const [a, b, c, d] = table.seats.map((row) => row.id);
		table.finishingRound = { reached: [b, d], toPlay: [] };
		for (const seat of [a, c]) table.answerCounts[seat].rightAnswers = 9;
		assert.deepEqual(
			lastCardGame.rank(table).map(({ place, seats }) => ({ place, seats })),
			[
				{ place: 1, seats: [b, d] },
				{ place: 3, seats: [a, c] },
			],
		);
	});
	for (const [id, oldVersion] of [
		["last-card", 16],
		["ladder", 16],
		["collect", 15],
	]) {
		it(
			id +
				" retires the previous snapshot and prunes its orphan beside a valid v17 save",
			() => {
				const match = game(id, 2, 5);
				const store = storeFixture(),
					pointer = "cloudforest.current-table-key";
				const retired = "cloudforest.game.v" + oldVersion + "." + id,
					current = "cloudforest.table-checkpoint.v18." + id;
				const body = JSON.stringify({ ...match.table, v: oldVersion });
				store.setItem(retired, body);
				store.setItem(pointer, retired);
				const keeper = savedGame({
					store,
					exclusive: (run) => run(),
					validate: match.engine.validate,
				});
				assert.equal(keeper.restore().table, null);
				assert.equal(store.getItem(retired), null);
				assert.equal(store.getItem(pointer), null);
				keeper.commit(null, { table: match.table, events: [] });
				assert.equal(store.getItem(pointer), current);
				store.setItem(retired, body);
				assert.deepEqual(keeper.restore().table?.covers, ["pause"]);
				assert.equal(store.getItem(retired), null);
				assert.equal(JSON.parse(store.getItem(current)).v, 18);
			},
		);
	}
	it("Collect offers one, two or three decks with two selected", () => {
		const { rules } = game("collect", 2).table;
		assert.deepEqual(rules.game.deckChoices, [1, 2, 3]);
		assert.equal(rules.game.deckRebuildLimit, 2);
	});
});

it("a Collect miss burns the last top before rebuilding the whole pile", () => {
	const match = game("collect", 3);
	const { zones } = match.table;
	const [last, ...earlier] = zones.deck;
	zones.pile.push(...zones.deck.splice(1));
	const mover = match.table.turnSeat;
	const held = [...hand(match.table, mover)];
	match.press(match.actions("play")[0]);
	match.answer("wrong");
	match.choose("next");
	assert.deepEqual(hand(match.table, mover), held);
	assert.deepEqual(match.table.zones.pile, []);
	assert.deepEqual(
		match.table.zones.deck.toSorted(),
		[last, ...earlier].sort(),
	);
	assert.deepEqual(
		match.events.map((e) => e.type),
		["discarded", "deckEmptied", "rebuilt", "turnOpened"],
	);
	assert.equal(match.events[0].id, last);
	assert.ok(match.engine.validate(match.table));
});

it("a list filled by the last draw wins before deck exhaustion", () => {
	const match = game("collect", 4),
		table = match.table;
	const mover = table.turnSeat,
		list = table.collect.aims[mover];
	const held = hand(table, mover),
		deck = table.zones.deck;
	const listed = (id) =>
		list.includes(table.cardPlaces[id].service) ||
		table.cardPlaces[id].kind === "joker";
	const swap = (i, j) => {
		[held[i], deck[j]] = [deck[j], held[i]];
	};
	// the hand holds the list but its last service, and the last card of the last deck is that service
	for (const service of list.slice(0, -1)) {
		if (held.some((id) => table.cardPlaces[id].service === service)) continue;
		const from = deck.findIndex(
			(id) => table.cardPlaces[id].service === service,
		);
		assert.ok(from >= 0);
		swap(
			held.findIndex((id) => !listed(id)),
			from,
		);
	}
	const last = deck.findIndex(
		(id) => table.cardPlaces[id].service === list.at(-1),
	);
	assert.ok(last >= 0);
	[deck[0], deck[last]] = [deck[last], deck[0]];
	table.zones.pile.push(...deck.splice(1));
	table.rebuilds = table.rules.game.deckRebuildLimit - 1;
	assert.ok(match.engine.validate(table));
	match.press(match.actions("play").find((a) => !listed(a.id)));
	match.answer("right");
	match.choose("next");
	assert.equal(match.table.phase, "owing");
	match.choose("draw");
	assert.equal(match.table.endReason, "list-met");
	assert.equal(match.table.zones.deck.length, 0);
	assert.deepEqual(match.table.finishingRound.reached, [mover]);
	assert.equal(match.table.report.places[0].seat, mover);
	assert.deepEqual(
		match.events.map((e) => e.type),
		["drew", "deckEmptied", "roundFinishing", "ended"],
	);
});
