// rejects a debt stored against a resting turn.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { isCycleCheckpointValid } from "../../../../../../src/cloudforest/features/table/engine/cycle-checkpoint.mjs";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";

it("rejects a debt stored against a resting turn", () => {
	const table = game("last-card", 2, 5).table;
	assert.equal(
		isCycleCheckpointValid(table, { id: "last-card", usesPlaces: true }),
		true,
	);
	const damaged = structuredClone(table);
	damaged.owed[damaged.turnSeat].push({ reason: "king", count: 2 });
	assert.equal(
		isCycleCheckpointValid(damaged, { id: "last-card", usesPlaces: true }),
		false,
	);
});

// Each damaged position differs from a reachable checkpoint in one invariant.

describe("Restoring the table cycle", () => {
	const damages = [
		["duplicate physical ownership", (t) => t.zones.pile.push(t.zones.deck[0])],
		[
			"a transient phase",
			(t) => {
				t.phase = "rebuild";
			},
		],
		[
			"an unknown debt reason",
			(t) => {
				t.owed[t.turnSeat] = [{ reason: "search", count: 1 }];
			},
		],
		[
			"a missing debt list",
			(t) => {
				delete t.owed[t.turnSeat];
			},
		],
		[
			"an owed take outside owing",
			(t) => t.owed[t.turnSeat].push({ reason: "king", count: 2 }),
		],
		[
			"a nonpositive take",
			(t) => t.owed[t.turnSeat].push({ reason: "king", count: 0 }),
		],
		[
			"a deck game with no rebuild remaining but an extra rebuild recorded",
			(t) => {
				t.rebuilds = t.rules.game.deckRebuildLimit;
			},
		],
		[
			"an unrelated game state",
			(t) => {
				t.ladder = {};
			},
		],
		[
			"a direction saved as text",
			(t) => {
				t.lastCard.direction = "1";
			},
		],
		[
			"an unknown followed card",
			(t) => {
				t.lastCard.followSuit = "cone";
				t.lastCard.followCard = "unknown";
			},
		],
		[
			"a missing binding",
			(t) => {
				delete t.cardQuestions[t.zones["hand:" + t.turnSeat][0]];
			},
		],
		[
			"a binding outside the pool",
			(t) => {
				t.cardQuestions[t.zones["hand:" + t.turnSeat][0]] = "unknown";
			},
		],
		[
			"a phantom completed turn",
			(t) => {
				t.completedTurns++;
			},
		],
		[
			"a duplicate finisher",
			(t) => {
				t.finishingRound = { reached: [t.turnSeat, t.turnSeat], toPlay: [] };
			},
		],
		[
			"a pending play before the first question",
			(t) => {
				t.lastCard.pending = { id: t.zones.deck[0], dropsLeft: 0 };
			},
		],
		[
			"a draw counter with a fraction",
			(t) => {
				t.takenThisTurn = 0.5;
			},
		],
		[
			"a retired counter",
			(t) => {
				t.lastCard.passedTurns = 0;
			},
		],
	];
	for (const [name, damage] of damages)
		it("refuses " + name, () => {
			const match = game("last-card", 3);
			const copy = structuredClone(match.table);
			assert.ok(match.engine.isCheckpointValid(copy));
			damage(copy);
			assert.equal(match.engine.isCheckpointValid(copy), false);
		});
	it("only a king can leave a take owed by a waiting seat", () => {
		const match = game("last-card", 2);
		const saved = structuredClone(match.table);
		const other = saved.seats.find(({ id }) => id !== saved.turnSeat).id;
		saved.owed[other] = [{ reason: "king", count: 2 }];
		assert.equal(match.engine.isCheckpointValid(saved), true);
		saved.owed[other][0].reason = "penalty";
		assert.equal(match.engine.isCheckpointValid(saved), false);
	});
	for (const id of ["collect", "ladder"])
		it(id + " refuses an empty deck when the next press needs it", () => {
			const match = game(id, id === "ladder" ? 1 : 2, 5);
			const saved = structuredClone(match.table);
			if (id === "ladder") {
				const hand = saved.zones["hand:" + saved.turnSeat];
				for (const card of hand) delete saved.cardQuestions[card];
				saved.zones.pile.push(...hand.splice(0));
			}
			saved.zones.pile.push(...saved.zones.deck.splice(1));
			assert.equal(match.engine.isCheckpointValid(saved), true);
			saved.zones.pile.push(saved.zones.deck.pop());
			assert.equal(match.engine.isCheckpointValid(saved), false);
		});
	it("refuses a Collect owed draw whose hand is already full", () => {
		const match = game("collect", 2);
		match.press(match.actions("play")[0]);
		match.answer("right");
		match.choose("next");
		const saved = structuredClone(match.table);
		assert.equal(saved.phase, "owing");
		assert.equal(match.engine.isCheckpointValid(saved), true);
		saved.zones["hand:" + saved.turnSeat].push(saved.zones.deck.shift());
		assert.equal(match.engine.isCheckpointValid(saved), false);
	});
	it("refuses a rung that disagrees with the settled verdict", () => {
		const match = game("ladder", 1, 5);
		match.playCard();
		match.answer("right");
		const copy = structuredClone(match.table);
		assert.ok(match.engine.isCheckpointValid(copy));
		copy.ladder.rungs[copy.turnSeat] = 0;
		assert.equal(match.engine.isCheckpointValid(copy), false);
	});
	it("refuses a Collect target list stored as a string", () => {
		const match = game("collect", 2);
		const copy = structuredClone(match.table);
		copy.collect.aims[copy.turnSeat] = Array(copy.rules.game.fixedListEntries)
			.fill("x")
			.join("");
		assert.equal(match.engine.isCheckpointValid(copy), false);
	});
	it("refuses a foreign verdict in a retained pass", () => {
		const match = game("ladder", 2, 5);
		match.playCard();
		match.answer("wrong");
		const copy = structuredClone(match.table);
		assert.ok(match.engine.isCheckpointValid(copy));
		copy.ledger.attempts.at(-1).outcome = "unknown";
		assert.equal(match.engine.isCheckpointValid(copy), false);
	});
});

describe("The Collect draw after a right answer", () => {
	it("the card answered right goes into the rebuilt deck after the last deck card leaves, and the turn passes", () => {
		const match = game("collect", 3);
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
		assert.ok(table.zones["hand:" + readTableTurnSeat].includes(top));
		assert.equal(match.engine.isCheckpointValid(table), true);
	});
});

it("Collect passes a winning turn at once to the first remaining seat of the finishing round", () => {
	const match = game("collect", 4);
	const table = match.table,
		readTableTurnSeat = table.turnSeat;
	const ids = table.seats.map((s) => s.id);
	const start = ids.indexOf(readTableTurnSeat);
	const order = [...ids.slice(start), ...ids.slice(0, start)];
	const hand = table.zones["hand:" + readTableTurnSeat],
		deck = table.zones.deck;
	const list = table.collect.aims[readTableTurnSeat];
	const listed = (id) =>
		list.includes(table.cardPlaces[id].service) ||
		table.cardPlaces[id].kind === "joker";
	const swap = (a, i, b, j) => {
		[a[i], b[j]] = [b[j], a[i]];
	};
	// the hand takes the list's services but the last from the deck; the deck's top is the last
	for (const service of list.slice(0, -1)) {
		if (hand.some((id) => table.cardPlaces[id].service === service)) continue;
		const from = deck.findIndex(
			(id) => table.cardPlaces[id].service === service,
		);
		assert.ok(from >= 0);
		swap(
			hand,
			hand.findIndex((id) => !listed(id)),
			deck,
			from,
		);
	}
	swap(
		deck,
		0,
		deck,
		deck.findIndex((id) => table.cardPlaces[id].service === list.at(-1)),
	);
	assert.ok(match.engine.isCheckpointValid(table));
	match.press(match.actions("play").find((a) => !listed(a.id)));
	match.answer("right");
	match.choose("next");
	match.choose("draw");
	const passed = match.table;
	assert.equal(passed.turnSeat, order[1]);
	assert.deepEqual(passed.finishingRound, {
		reached: [readTableTurnSeat],
		toPlay: order.slice(1),
	});
	assert.equal(match.engine.isCheckpointValid(passed), true);
	const skipped = structuredClone(passed);
	skipped.finishingRound.toPlay.shift();
	assert.equal(match.engine.isCheckpointValid(skipped), false);
});
