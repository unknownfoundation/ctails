// The shared turn cycle deals, moves turns, and manages the finishing round.
import {
	playCollectToDraw,
	prepareCollectListBeforeDraw,
} from "../../../../../fixtures/cloudforest/collect-finishing-fixture.mjs";

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { resolveQuestionCardEffect } from "../../../../../../src/cloudforest/features/table/engine/games/last-card-effect.mjs";
import { formatHandZone } from "../../../../../../src/cloudforest/features/table/engine/hands.mjs";
import { listCycleActions } from "../../../../../../src/cloudforest/features/table/engine/table-cycle.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import {
	game,
	hand,
	ladderCards,
	lastCardTable,
	rule,
} from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	card,
	storeFixture,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";

const registerDealsSuitedRankOnceBindsCases = () => {
	for (const [id, size] of [
		["last-card", 56],
		["ladder", 52],
	]) {
		it(`${id} deals each suited rank once and binds every hand card`, () => {
			const { table } = game({ id, seats: 4, length: 5 });
			const places = Object.values(table.cardPlaces);
			assert.equal(places.length, size);
			assert.equal(
				new Set(
					places
						.filter((targetCard) => targetCard.suit)
						.map((targetCard) => targetCard.rank + targetCard.suit),
				).size,
				52,
			);
			const hands = table.seats.flatMap(({ id: targetId }) =>
				hand(table, targetId),
			);
			assert.deepEqual(
				Object.keys(table.cardQuestions).sort(calculateTextOrder),
				hands.sort(),
			);
			assert.equal(table.zones.deck.length, size - hands.length);
			assert.deepEqual(table.zones.pile, []);
			assert.equal(table.stock, undefined);
		});
	}

	it("a small pool binds complete passes at the deal and survives out-of-order plays", () => {
		const match = game({
			id: "ladder",
			seats: 4,
			length: 5,
			records: ladderCards.slice(0, 6),
		});
		const bindings = Object.values(match.table.cardQuestions);
		for (const id of Object.keys(match.table.ledger.questions))
			assert.equal(bindings.filter((bound) => bound === id).length, 4);
		for (let turn = 0; turn < 20; turn++) {
			const choice = match.actions("play").at(-1);
			const bound = match.table.cardQuestions[choice.id];
			match.press(choice);
			assert.equal(match.table.question.id, bound);
			assert.equal(match.table.zones.pile.at(-1), choice.id);
			for (const type of ["show", "mark", "next"]) {
				assert.ok(
					match.engine.isCheckpointValid(match.table),
					match.table.phase,
				);
				match.press(
					match
						.actions(type)
						.find((action) => type !== "mark" || action.outcome === "wrong"),
				);
			}
		}
	});
};

const registerLastCardRanksAllFinishersCases = () => {
	it("Last card ranks all finishers first and equal right-answer totals together", () => {
		const { table } = game({ id: "last-card", seats: 4 });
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
		it(`${id} prunes an orphaned previous snapshot beside a valid v19 save`, () => {
			const match = game({ id, seats: 2, length: 5 });
			const store = storeFixture(),
				pointer = "cloudforest.current-table-key";
			const retired = `cloudforest.game.v${oldVersion}.${id}`,
				current = `cloudforest.table-checkpoint.${id}`;
			const body = JSON.stringify({ ...match.table, v: oldVersion });
			store.setItem(retired, body);
			const keeper = buildCheckpointStore({
				store,
				exclusive: (run) => run(),
				validate: match.engine.isCheckpointValid,
			});
			assert.equal(keeper.loadPlayCheckpoint().table, null);
			assert.equal(store.getItem(retired), null);
			assert.equal(store.getItem(pointer), null);
			keeper.saveCheckpointTransition(null, {
				table: match.table,
				events: [],
			});
			assert.equal(store.getItem(pointer), current);
			store.setItem(retired, body);
			assert.deepEqual(keeper.loadPlayCheckpoint().table?.covers, ["pause"]);
			assert.equal(store.getItem(retired), null);
			assert.equal(JSON.parse(store.getItem(current)).v, 20);
		});
	}
	it("Collect offers one, two or three decks with two selected", () => {
		const { rules } = game({ id: "collect", seats: 2 }).table;
		assert.deepEqual(rules.game.deckChoices, [1, 2, 3]);
		assert.equal(rules.game.deckCount, 2);
	});
};

it("offers a deck press when there is no playable card", () => {
	const seat = "first";
	const blank = {
		phase: "choose",
		turnSeat: seat,
		zones: { [formatHandZone(seat)]: [] },
	};
	const blocked = {
		...blank,
		zones: { [formatHandZone(seat)]: ["miss"], pile: ["follow"] },
		cardPlaces: {
			miss: { kind: "number", suit: "cone", rank: "2" },
			follow: { kind: "number", suit: "leaf", rank: "3" },
		},
		lastCard: { followSuit: "leaf", followCard: "follow" },
	};
	assert.deepEqual(listCycleActions(blocked, lastCardGame, {}), [
		{ type: "draw", seat },
	]);
	assert.deepEqual(listCycleActions({ ...blank, ladder: {} }, ladder, {}), [
		{ type: "draw", seat },
	]);
});

const OPENING_HAND_SIZE = 6;

const HEIGHT = 5;

const ANSWER_MS = 45_000;

const lastCard = (position, outcome) => {
	// The deck is pressed between the verdict and the next playable hand.
	while (position.actions("draw").length) position.act("draw");
	position.act("play");
	position.act("show", {}, ANSWER_MS);
	position.act("mark", { outcome });
	position.act("next");
};

const opening = Array.from({ length: OPENING_HAND_SIZE }, (_, index) =>
	card(`card-${index}`, { band: index === 0 ? "ace" : "low" }),
);

describe("Ladder endings", () => {
	it("shared evidence leaves one selected question and a complete opening", () => {
		const conflicting = opening.map((record, index) =>
			index === 1 ? { ...record, rests_on: opening[0].rests_on } : record,
		);
		assert.ok(
			startBoardGame(ladder, { count: HEIGHT, seats: 1, cards: opening }).table,
		);
		const { table } = startBoardGame(ladder, {
			count: HEIGHT,
			seats: 1,
			cards: conflicting,
		});
		assert.equal(Object.keys(table.ledger.questions).length, 5);
		assert.equal(table.zones["hand:seat-0"].length, 6);
	});

	it("misses through two refills preserve the floor and the running time", () => {
		const position = startBoardGame(ladder, {
			count: HEIGHT,
			seats: 1,
			cards: opening,
		});
		for (let turn = 0; turn < OPENING_HAND_SIZE * 2; turn++)
			lastCard(position, "wrong");
		const { table } = position;
		assert.equal(table.endReason, null);
		assert.equal(table.completedTurns, 12);
		assert.equal(table.activeMs, 540_000);
		assert.equal(table.ladder.rungs["seat-0"], 0);
		assert.deepEqual(table.answerCounts["seat-0"], {
			rightAnswers: 0,
			missedAnswers: 12,
		});
	});
});

// Exercise the resting table through the same actions offered to a player.

describe("The deck games at the table", () => {
	registerDealsSuitedRankOnceBindsCases();
	registerLastCardRanksAllFinishersCases();
});

it("a Collect miss burns the last top before rebuilding the whole pile", () => {
	const match = game({ id: "collect", seats: 3 });
	const { zones } = match.table;
	const [last, ...earlier] = zones.deck;
	zones.pile.push(...zones.deck.splice(1));
	const readTableTurnSeat = match.table.turnSeat;
	const held = [...hand(match.table, readTableTurnSeat)];
	match.press(match.actions("play")[0]);
	match.answer("wrong");
	match.choose("next");
	assert.deepEqual(hand(match.table, readTableTurnSeat), held);
	assert.deepEqual(match.table.zones.pile, []);
	assert.deepEqual(
		match.table.zones.deck.toSorted(calculateTextOrder),
		[last, ...earlier].sort(calculateTextOrder),
	);
	assert.deepEqual(
		match.events.map((e) => e.type),
		["discarded", "deckEmptied", "rebuilt", "turnOpened"],
	);
	assert.equal(match.events[0].id, last);
	assert.ok(match.engine.isCheckpointValid(match.table));
});

it("a list filled by the last draw wins before deck exhaustion", () => {
	const match = game({ id: "collect", seats: 4 }),
		table = match.table;
	const readTableTurnSeat = table.turnSeat;
	const { list, deck, listed } = prepareCollectListBeforeDraw(table);
	const last = deck.findIndex(
		(id) => table.cardPlaces[id].service === list.at(-1),
	);
	assert.ok(last >= 0);
	[deck[0], deck[last]] = [deck[last], deck[0]];
	table.zones.pile.push(...deck.splice(1));
	table.rebuilds = table.rules.game.deckCount - 1;
	playCollectToDraw(match, listed);
	assert.equal(match.table.phase, "owing");
	match.choose("draw");
	assert.equal(match.table.endReason, "list-met");
	assert.equal(match.table.zones.deck.length, 0);
	assert.deepEqual(match.table.finishingRound.reached, [readTableTurnSeat]);
	assert.equal(match.table.report.places[0].seat, readTableTurnSeat);
	assert.deepEqual(
		match.events.map((e) => e.type),
		["drew", "deckEmptied", "roundFinishing", "ended"],
	);
});

// Fixed hands let the same winning play fall on every seat of a round.

const cone = ["number", "cone"],
	leaf = ["number", "leaf"];

const winningPosition = (size, index, _kind = "number") => {
	const match = lastCardTable({ seats: size });
	const seats = match.arrange({
		hands: Array.from({ length: size }, (_, i) =>
			i === index ? [cone] : [cone, leaf],
		),
		stock: [leaf, cone],
	});
	match.table.turnSeat = seats[index];
	match.table.starter = seats[0];
	match.table.lastCard.playedSeats = seats.slice(0, index + 1);
	return { match, seats };
};

const playRight = (match) => {
	match.press("play");
	match.judge("right");
	match.press("next");
};

describe("The finishing round", () => {
	for (const size of [2, 3, 4])
		for (let index = 0; index < size; index++) {
			it(
				"a winner in seat " +
					(index + 1) +
					" of " +
					size +
					" leaves only the later seats",
				() => {
					const { match, seats } = winningPosition(size, index);
					playRight(match);
					assert.deepEqual(match.table.finishingRound, {
						reached: [seats[index]],
						toPlay: seats.slice(index + 1),
					});
					if (index === size - 1)
						assert.equal(match.table.endReason, "empty-hand");
					else {
						assert.equal(match.table.turnSeat, seats[index + 1]);
						assert.equal(match.table.endReason, null);
						assert.ok(match.engine.isCheckpointValid(match.table));
					}
				},
			);
		}
	for (const [size, kind, expectedEffect] of [
		[2, "jack", { kind: "playAgain" }],
		[2, "ace", { kind: "playAgain" }],
		[2, "number", null],
		[3, "jack", null],
		[3, "ace", null],
		[4, "jack", null],
		[4, "ace", null],
		[4, "king", { kind: "king", count: 2 }],
	]) {
		it(`finishing ${kind} at ${size} seats obeys the finishing turn order`, () => {
			const match = lastCardTable({ seats: size });
			const seats = match.arrange({
				hands: [
					[cone],
					[[kind, "cone"], cone],
					...Array.from({ length: size - 2 }, () => [cone, leaf]),
				],
				stock: [cone, leaf, cone],
			});
			match.table.starter = seats[0];
			match.table.lastCard.playedSeats = [seats[0]];
			playRight(match);
			match.press("play");
			match.judge("right");
			assert.deepEqual(
				resolveQuestionCardEffect(match.table, "right"),
				expectedEffect,
			);
			match.press("next");
			assert.equal(match.table.lastCard.direction, 1);
			if (size === 2 && kind === "number") {
				assert.equal(match.table.endReason, "empty-hand");
				assert.deepEqual(
					match.table.report.places.map(({ place }) => place),
					[1, 2],
				);
				return;
			}
			const remaining = seats.slice(size === 2 ? 1 : 2);
			assert.deepEqual(match.table.finishingRound, {
				reached: [seats[0]],
				toPlay: remaining,
			});
			assert.equal(match.table.turnSeat, remaining[0]);
			assert.equal(match.table.endReason, null);
			assert.deepEqual(
				match.table.owed[remaining[0]],
				kind === "king" ? [{ reason: "king", count: 2 }] : [],
			);
			assert.equal(match.engine.isCheckpointValid(match.table), true);
			if (size === 2) {
				playRight(match);
				assert.equal(match.table.endReason, "empty-hand");
				assert.deepEqual(match.table.finishingRound.reached, seats);
			}
		});
	}
	it("the configured three-seat replay leaves the acting seat owing its next turn", () => {
		const match = lastCardTable({
			seats: 3,
			gameRules: { ...rule("last-card"), aceReplaySeatCount: 3 },
		});
		const seats = match.arrange({
			hands: [[cone], [["ace", "cone"], cone], [cone, leaf]],
			stock: [cone, leaf, cone],
		});
		match.table.starter = seats[0];
		match.table.lastCard.playedSeats = [seats[0]];
		playRight(match);
		playRight(match);
		assert.equal(match.table.turnSeat, "seat-1");
		assert.deepEqual(match.table.finishingRound.toPlay, ["seat-1", "seat-2"]);
		assert.equal(match.table.endReason, null);
		assert.equal(match.engine.isCheckpointValid(match.table), true);
		playRight(match);
		assert.equal(match.table.turnSeat, "seat-2");
	});
	it("every later finisher remains first and the final turn closes the round", () => {
		const match = lastCardTable({ seats: 3 });
		const seats = match.arrange({
			hands: [[cone], [cone], [cone]],
			stock: [leaf],
		});
		match.table.starter = seats[0];
		match.table.lastCard.playedSeats = [seats[0]];
		for (const seat of seats) {
			assert.equal(match.table.turnSeat, seat);
			playRight(match);
		}
		assert.deepEqual(match.table.finishingRound, {
			reached: seats,
			toPlay: [],
		});
		assert.deepEqual(
			match.table.report.places.map((row) => row.place),
			[1, 1, 1],
		);
	});
});

// A king hands its penalty to one seat and keeps the turn there through both presses.

describe("The king’s turn", () => {
	for (const outcome of ["right", "wrong", "late"]) {
		it(
			"a " +
				outcome +
				" king queues two presses on the owing seat before another play",
			() => {
				let match;
				const createKingQueuesTwoPressesOwingSeatCase =
					() =>
					({ id }) =>
						match.table.cardPlaces[id].kind === "king";
				for (let seed = 0; seed < 64; seed++) {
					match = game({
						id: "last-card",
						seats: 2,
						length: undefined,
						records: undefined,
						seed,
					});
					if (
						match
							.actions("play")
							.some(createKingQueuesTwoPressesOwingSeatCase())
					)
						break;
				}
				const king = match
					.actions("play")
					.find(({ id }) => match.table.cardPlaces[id].kind === "king");
				const actor = king.seat;
				const receiver =
					outcome === "right"
						? match.table.seats.find(({ id }) => id !== actor).id
						: actor;
				match.press(king);
				assert.deepEqual(
					match.events.map((event) => event.type),
					["played", "questionOpened"],
				);
				const before = hand(match.table, receiver).length;
				const top = match.table.zones.deck.slice(0, 2);
				if (outcome === "late")
					match.press(match.actions("clock")[0], match.table.answerMs);
				else match.answer(outcome);
				assert.equal(hand(match.table, receiver).length, before);
				match.choose("next");
				for (const count of [2, 1]) {
					assert.equal(match.table.phase, "owing");
					assert.equal(match.table.turnSeat, receiver);
					assert.deepEqual(match.table.owed[receiver], [
						{ reason: outcome === "right" ? "king" : "missedKing", count },
					]);
					assert.equal(match.table.question, null);
					assert.equal(match.table.answerLeftMs, null);
					assert.ok(match.engine.isCheckpointValid(match.table));
					match.choose("draw");
					assert.equal(hand(match.table, receiver).length, before + 3 - count);
					assert.equal(hand(match.table, receiver).at(-1), top[2 - count]);
				}
				assert.equal(match.table.zones.pile.at(-1), king.id);
				assert.ok(match.engine.isCheckpointValid(match.table));
			},
		);
	}
});
