// Drive the Last card rules through accepted actions and an injected clock.
import { resolveSourceUrl } from "../../../../../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../../../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { tableSceneFor } from "../../../../../../support/cloudforest/scene-fixture.mjs";
import { countDecksLeft as decksLeft } from "../../../../../../../src/cloudforest/features/table/engine/deck/card-deck.mjs";
import { lastCardGame } from "../../../../../../../src/cloudforest/pages/scheduled-rules.mjs";
import { requireAdmissibleQuestions } from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { resolveSelectedOffer } from "../../../../../../../src/cloudforest/engine/offer.mjs";
import { buildCheckpointStore } from "../../../../../../../src/cloudforest/adapters/checkpoint-store.mjs";
import {
	storeFixture,
	storeSnapshot,
} from "../../../../../../support/cloudforest/fixtures.mjs";
import {
	hand,
	lastCardQuestions,
	lastCardTable as fixture,
	rule,
} from "../../../../../../support/cloudforest/sheet-table.mjs";
import {
	act,
	ANSWER_MS,
	finishChoice,
	handOf,
	makeQuestions,
	startTable,
} from "../../../../../../support/cloudforest/last-card-table-fixture.mjs";

const id = "last-card";
const suits = ["cone", "leaf", "acorn", "mushroom"];
const cone = ["number", "cone"];
const leaf = ["number", "leaf"];
const joker = ["joker"];
const special = ["jack", "queen", "king", "ace", "joker"];

function restoreLastCard(game) {
	const store = storeFixture();
	storeSnapshot(store, game.table);
	const { table, events } = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		isCheckpointValid: game.engine.isCheckpointValid,
	}).loadPlayCheckpoint();
	assert.deepEqual(events, []);
	assert.deepEqual(table?.covers, ["pause"]);
	game.loadPlayCheckpoint(table);
	game.press("resume");
}

function finishRoundWithMisses(game) {
	while (!game.table.endReason) {
		if (game.actions("draw").length) game.press("draw");
		else {
			game.press("play");
			game.judge("wrong");
			game.press("next");
		}
	}
}

function keeperFor(table, engine) {
	const store = storeFixture();
	storeSnapshot(store, { ...table, runningSince: null });
	return buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		isCheckpointValid: engine.isCheckpointValid,
	});
}

describe("Last card", () => {
	it("a king adds two cards by presses even to a twelve-card hand", () => {
		for (const room of [0, 1, 2]) {
			const game = fixture();
			const held = [
				cone,
				...Array.from({ length: 11 - room }, (_, index) =>
					index % 2 ? leaf : ["number", "mushroom"],
				),
			];
			const [, next] = game.arrange({
				hands: [[["king", "cone"], leaf], held],
				stock: [leaf, leaf, leaf],
			});
			const before = [...hand(game.table, next)];
			const stock = [...game.table.zones.deck];
			game.press("play");
			game.judge("right");
			game.press("next");
			game.press("draw");
			assert.deepEqual(hand(game.table, next), [...before, stock[0]]);
			game.press("draw");
			assert.deepEqual(hand(game.table, next), [
				...before,
				...stock.slice(0, 2),
			]);
			assert.deepEqual(game.table.zones.deck, stock.slice(2));
			assert.equal(
				game.events.filter((event) => event.type === "drew").length,
				1,
			);
		}
	});

	it("a full hand with no playable card draws successive cards and keeps the suit", () => {
		const game = fixture();
		// A right joker names the suit and leaves no rank to match, so the leaves cannot fit by rank either.
		const [, next] = game.arrange({
			hands: [
				[joker, leaf],
				Array.from({ length: 12 }, (_, i) =>
					i % 2 ? leaf : ["number", "acorn"],
				),
			],
			stock: [leaf, cone],
		});
		const before = [...hand(game.table, next)];
		const [top, fit] = game.table.zones.deck;
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("nameSuit", { suit: "cone" });
		assert.deepEqual(
			game.actions("draw").map(({ seat }) => seat),
			[next],
		);
		game.press("draw");
		assert.deepEqual(hand(game.table, next), [...before, top]);
		assert.deepEqual(game.table.zones.deck, [fit]);
		assert.deepEqual(game.actions("play"), []);
		game.press("draw");
		assert.deepEqual(hand(game.table, next), [...before, top, fit]);
		assert.deepEqual(
			game.actions("play").map(({ id }) => id),
			[fit],
		);
		assert.equal(game.table.lastCard.followSuit, "cone");
		restoreLastCard(game);
	});

	it("a full hand keeps the last unfit draw and searches the rebuilt deck", () => {
		const game = fixture();
		// A right joker names the suit and leaves no rank to match, so the leaves cannot fit by rank either.
		const [, next] = game.arrange({
			hands: [
				[joker, leaf],
				Array.from({ length: 12 }, (_, i) =>
					i % 2 ? leaf : ["number", "acorn"],
				),
			],
			stock: [leaf],
		});
		const before = [...hand(game.table, next)];
		const stock = [...game.table.zones.deck];
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("nameSuit", { suit: "cone" });
		assert.deepEqual(
			game.actions("draw").map(({ seat }) => seat),
			[next],
		);
		game.press("draw");
		assert.deepEqual(hand(game.table, next), [...before, stock[0]]);
		assert.equal(game.table.rebuilds, 1);
		while (!game.actions("play").length) game.press("draw");
		const [fit] = game.actions("play");
		assert.ok(
			game.table.cardPlaces[fit.id].suit === "cone" ||
				game.table.cardPlaces[fit.id].kind === "joker",
		);
		game.press("play", { id: fit.id });
		assert.equal(game.table.question.placeId, fit.id);
	});

	it("a twelve-card hand leaves its missed card on the pile and takes the penalty", () => {
		const game = fixture();
		const [seat] = game.arrange({
			hands: [
				[
					cone,
					...Array.from({ length: 11 }, (_, i) =>
						i % 2 ? leaf : ["number", "acorn"],
					),
				],
				[cone],
			],
			stock: [leaf, leaf],
		});
		const before = [...hand(game.table, seat)];
		const stock = [...game.table.zones.deck];
		game.press("play");
		game.judge("wrong");
		assert.ok(game.engine.isCheckpointValid(game.table));
		game.press("next");
		assert.equal(game.table.zones.pile.at(-1), before[0]);
		assert.deepEqual(hand(game.table, seat), before.slice(1));
		game.press("draw");
		assert.deepEqual(hand(game.table, seat), [...before.slice(1), stock[0]]);
		assert.deepEqual(game.table.zones.deck, stock.slice(1));
	});

	it("2.01 the seat that plays the ordinary card answers its question", () => {
		const game = fixture();
		const seat = game.table.turnSeat;
		game.press("play");
		assert.deepEqual(game.table.question.seats, [seat]);
	});

	it("2.02 a right answer leaves the other card and draws no penalty", () => {
		const game = fixture();
		const [seat] = game.arrange({
			hands: [[cone, leaf], [cone]],
			stock: [leaf],
		});
		const [, kept] = hand(game.table, seat);
		const stock = [...game.table.zones.deck];
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.deepEqual(hand(game.table, seat), [kept]);
		assert.deepEqual(game.table.zones.deck, stock);
	});

	it("2.03 on a wrong or late ordinary answer the played card stays on the pile, the player takes the top and follows its suit", () => {
		for (const outcome of ["wrong", "late"]) {
			const game = fixture();
			const [seat] = game.arrange({
				hands: [[cone, leaf], [cone]],
				stock: [leaf],
			});
			const [played, kept] = hand(game.table, seat);
			const [top] = game.table.zones.deck;
			game.press("play");
			game.judge(outcome);
			assert.equal(game.table.lastCard.followSuit, "cone");
			game.press("next");
			assert.deepEqual(hand(game.table, seat), [kept]);
			game.press("draw");
			assert.deepEqual(hand(game.table, seat), [kept, top]);
			assert.equal(game.table.zones.pile.at(-1), played);
		}
	});

	it("2.04 a missed special takes its configured penalty and keeps its suit and direction", () => {
		for (const kind of special) {
			const game = fixture({ seats: 3 });
			const [seat, , next] = game.arrange({
				hands: [
					[kind === "joker" ? joker : [kind, "cone"], leaf],
					[cone],
					[cone],
				],
				stock: [leaf, leaf],
				direction: -1,
			});
			const [top, second] = game.table.zones.deck;
			game.press("play");
			game.judge("wrong");
			game.press("next");
			assert.equal(game.table.lastCard.followSuit, "cone");
			assert.equal(game.table.lastCard.direction, -1);
			game.press("draw");
			assert.equal(hand(game.table, seat).at(-1), top);
			if (kind === "king") {
				game.press("draw");
				assert.equal(hand(game.table, seat).at(-1), second);
			} else assert.deepEqual(game.table.zones.deck, [second]);
			assert.equal(game.table.turnSeat, next);
		}
	});

	it("RM.01 / 2.05 a seat with no card that fits draws until one fits, and an unfit draw keeps the turn", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[cone, cone], [leaf]],
			stock: [leaf],
			reserve: [cone, leaf],
		});
		const [oldTop] = game.table.zones.deck;
		game.press("play");
		game.judge("right");
		game.press("next");
		const before = game.table.completedTurns;
		assert.deepEqual(
			game.actions("draw").map(({ seat: drawer }) => drawer),
			[next],
		);
		game.press("draw");
		assert.deepEqual(hand(game.table, next).slice(1), [oldTop]);
		assert.equal(game.table.turnSeat, next);
		assert.equal(game.table.completedTurns, before);
		assert.equal(
			game.events.some((event) => event.type === "turnPassed"),
			false,
		);
		for (let draws = 1; !game.actions("play").length; draws++) {
			assert.ok(
				draws <= Object.keys(game.table.cardPlaces).length,
				"a fitting card exists in the scripted deck",
			);
			assert.deepEqual(
				game.actions("draw").map(({ seat: drawer }) => drawer),
				[next],
			);
			game.press("draw");
		}
		assert.equal(game.table.turnSeat, next);
		assert.equal(
			game.events.some((event) => event.type === "turnPassed"),
			false,
		);
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.equal(game.table.completedTurns, before + 1);
	});

	it("2.05b a drawn card that fits stays in the turn and can be played at once", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[cone, leaf], [leaf]],
			stock: [cone],
			reserve: [leaf],
		});
		const [fit] = game.table.zones.deck;
		game.press("play");
		game.judge("right");
		game.press("next");
		const before = game.table.completedTurns;
		game.press("draw");
		assert.equal(game.table.turnSeat, next);
		assert.equal(game.table.completedTurns, before);
		assert.deepEqual(
			game.actions("play").map((action) => action.id),
			[fit],
		);
		assert.equal(game.table.takenThisTurn, 1);
	});

	it("2.06 an empty draw pile lays a fitting card and keeps the table live", () => {
		const game = fixture();
		const [, next] = game.arrange({ hands: [[cone, leaf], [leaf]] });
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.equal(game.table.rebuilds, 1);
		assert.deepEqual(
			game.actions("draw").map(({ seat }) => seat),
			[next],
		);
		const top = game.table.zones.deck[0];
		game.press("draw");
		assert.equal(game.table.endReason, null);
		assert.equal(game.table.turnSeat, next);
		assert.equal(hand(game.table, next).at(-1), top);
		assert.deepEqual(
			game.events.filter((e) => e.type === "drew").map((e) => e.id),
			[top],
		);
	});

	it("the opening deal counts as cards drawn from the deck", () => {
		const game = fixture();
		const dealt = game.table.seats.reduce(
			(count, { id }) => count + hand(game.table, id).length,
			0,
		);
		assert.equal(
			game.table.zones.deck.length,
			Object.keys(game.table.cardPlaces).length - dealt,
		);
	});

	it("2.07 a right jack skips the next seat in either direction", () => {
		for (const direction of [1, -1]) {
			const game = fixture({ seats: 4 });
			const seats = game.arrange({
				hands: [[["jack", "cone"], leaf], [cone], [cone], [cone]],
				direction,
			});
			const expected = seats[2];
			game.press("play");
			game.judge("right");
			game.press("next");
			assert.equal(game.table.turnSeat, expected);
		}
	});

	it("2.08 the actor chooses which extra card leaves and the queen stays on the pile", () => {
		const game = fixture();
		const [seat] = game.arrange({
			hands: [[["queen", "cone"], leaf, cone], [cone]],
		});
		const [queen, kept, removed] = hand(game.table, seat);
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.deepEqual(
			game.actions("remove").map((action) => action.id),
			[kept, removed],
		);
		game.press("remove", { id: removed, seat });
		assert.deepEqual(hand(game.table, seat), [kept]);
		assert.equal(game.table.zones.pile.at(-1), queen);
		assert.equal(game.table.zones.pile.at(-2), removed);
		assert.equal(game.table.completedTurns, 1);
	});

	it("2.09 a queen alone wins without an extra choice", () => {
		const game = fixture();
		const [seat] = game.arrange({ hands: [[["queen", "cone"]], [cone]] });
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.equal(game.table.endReason, "empty-hand");
		assert.equal(game.table.report.places[0].seat, seat);
		assert.deepEqual(game.actions("remove"), []);
	});

	it("2.10 a right king gives the next seat the configured top cards before playing", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[["king", "cone"], leaf], [cone]],
			stock: [leaf, leaf, cone],
		});
		const original = [...game.table.zones.deck];
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("draw");
		game.press("draw");
		assert.deepEqual(hand(game.table, next).slice(1), original.slice(0, 2));
		assert.deepEqual(game.table.zones.deck, original.slice(2));
		assert.equal(game.table.turnSeat, next);
	});

	it("2.10b a king refills a short pile and gives the next seat two draws", () => {
		for (const stock of [[leaf], []]) {
			const game = fixture();
			const [, next] = game.arrange({
				hands: [[["king", "cone"], leaf], [cone]],
				stock,
			});
			const expected = [...hand(game.table, next), ...game.table.zones.deck];
			game.press("play");
			game.judge("right");
			game.press("next");
			game.press("draw");
			game.press("draw");
			assert.deepEqual(
				hand(game.table, next).slice(0, expected.length),
				expected,
			);
			assert.equal(hand(game.table, next).length, 3);
			assert.equal(game.table.turnSeat, next);
		}
	});

	it("2.10b a king draws two cards even when the next question pass contains one", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[["king", "cone"], leaf], [cone]],
		});
		const question = lastCardQuestions.find(({ band }) => band === "court");
		game.table.ledger = requireAdmissibleQuestions([question]);
		for (const id of Object.keys(game.table.cardQuestions))
			game.table.cardQuestions[id] = question.id;
		const held = [...hand(game.table, next)];
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("draw");
		const first = game.events.filter((e) => e.type === "drew");
		game.press("draw");
		const draws = [...first, ...game.events.filter((e) => e.type === "drew")];
		assert.equal(draws.length, 2);
		assert.deepEqual(
			draws.map(({ seat, count }) => [seat, count]),
			[
				[next, 2],
				[next, 3],
			],
		);
		assert.deepEqual(hand(game.table, next), [
			...held,
			...draws.map(({ id }) => id),
		]);
	});

	it("2.11 a right ace reverses the direction either way", () => {
		for (const direction of [1, -1]) {
			const game = fixture({ seats: 3 });
			const seats = game.arrange({
				hands: [[["ace", "cone"], leaf], [cone], [cone]],
				direction,
			});
			game.press("play");
			game.judge("right");
			game.press("next");
			assert.equal(game.table.lastCard.direction, -direction);
			assert.equal(game.table.turnSeat, seats[direction === 1 ? 2 : 1]);
		}
	});

	it("2.12 at two seats the ace player acts again", () => {
		const game = fixture();
		const [seat] = game.arrange({ hands: [[["ace", "cone"], cone], [cone]] });
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.equal(game.table.turnSeat, seat);
		assert.equal(game.actions("play")[0].seat, seat);
	});

	it("2.13 the four jokers have distinct pictures and a ready joker fits each suit", () => {
		for (const follow of suits) {
			const game = fixture();
			const jokers = Object.values(game.table.cardPlaces ?? {}).filter(
				(place) => place.kind === "joker",
			);
			assert.equal(new Set(jokers.map((place) => place.artId)).size, 4);
			const [seat] = game.arrange({ hands: [[joker], [cone]], follow });
			assert.deepEqual(
				game.actions("play").map((action) => action.id),
				hand(game.table, seat),
			);
		}
	});

	it("2.14 the actor chooses the suit after a right joker and keeps control until choosing", () => {
		const game = fixture();
		const [seat, next] = game.arrange({ hands: [[joker, leaf], [leaf]] });
		game.press("play");
		assert.deepEqual(game.actions("nameSuit"), []);
		game.judge("right");
		game.press("next");
		assert.deepEqual(
			game.actions("nameSuit").map((action) => [action.seat, action.suit]),
			suits.map((suit) => [seat, suit]),
		);
		game.press("nameSuit", { suit: "leaf" });
		assert.equal(game.table.lastCard.followSuit, "leaf");
		assert.equal(game.table.turnSeat, next);
	});

	it("2.15 the followed card and suit survive a missed special verdict", () => {
		const game = fixture();
		game.arrange({
			hands: [[["king", "leaf"], cone], [leaf]],
			stock: [cone],
			follow: "leaf",
		});
		const followed = game.table.lastCard.followCard;
		assert.ok(game.table.zones.pile.includes(followed));
		assert.equal(game.table.lastCard.followSuit, "leaf");
		game.press("play");
		game.judge("wrong");
		assert.equal(game.table.lastCard.followSuit, "leaf");
	});

	it("N075 restores a wrong special with a refilled penalty and keeps the original suit through Next", () => {
		const game = fixture();
		const [seat] = game.arrange({
			hands: [[joker, cone], [cone]],
			pile: [cone],
			follow: "leaf",
		});
		const [specialCard] = hand(game.table, seat);
		const pile = [...game.table.zones.pile];
		assert.equal(game.table.cardPlaces[pile.at(-1)].suit, "cone");
		game.press("play", { id: specialCard });
		game.judge("wrong");
		const settled = game.table;
		assert.equal(settled.question.handEffect, undefined);
		assert.equal(settled.lastCard.followSuit, "leaf");
		restoreLastCard(game);
		assert.equal(game.table.phase, "judged");
		assert.deepEqual(game.table.question, settled.question);
		assert.deepEqual(game.table.lastCard.pending, settled.lastCard.pending);
		assert.deepEqual(
			game.table.results.map(({ id, seat, outcome }) => [id, seat, outcome]),
			[[settled.question.id, seat, "wrong"]],
		);
		game.press("next");
		assert.equal(game.table.lastCard.followSuit, "leaf");
		assert.equal(game.table.phase, "owing");
		assert.equal(game.table.lastCard.pending.id, specialCard);
		assert.equal(game.table.rebuilds, 1);
		assert.deepEqual(game.table.zones.pile, [pile.at(-1), specialCard]);
		assert.ok(
			game.engine.isCheckpointValid(game.table),
			"a rebuilt checkpoint must restore while the missed joker is pending",
		);
		restoreLastCard(game);
		game.press("draw");
		assert.equal(game.table.lastCard.pending, null);
		assert.deepEqual(lastCardGame.keepsOnRebuild(game.table), [pile.at(-1)]);
		assert.equal(hand(game.table, seat).length, 2);
	});

	it("2.16 the empty hand wins and equally ranked seats share second before fourth", () => {
		for (const finishingCard of [cone, ["king", "cone"]]) {
			const game = fixture({ seats: 4 });
			const firstLoser = finishingCard === cone ? [cone] : [cone, cone, cone];
			const seats = game.arrange({
				hands: [[finishingCard], [cone], firstLoser, firstLoser],
			});
			game.table.answerCounts[seats[1]].rightAnswers = 2;
			game.table.answerCounts[seats[2]].rightAnswers = 2;
			game.table.answerCounts[seats[3]].rightAnswers = 1;
			game.press("play");
			game.judge("right");
			game.press("next");
			finishRoundWithMisses(game);
			assert.deepEqual(
				game.table.report.places.map((row) => [row.seat, row.place]),
				seats.map((seat, index) => [seat, [1, 2, 2, 4][index]]),
			);
		}
	});

	it("2.17 a miss on the last card draws a new card and keeps the turn legal", () => {
		for (const outcome of ["wrong", "late"]) {
			const game = fixture();
			const [seat, next] = game.arrange({
				hands: [[cone], [leaf]],
				pile: [leaf],
			});
			const _pile = [...game.table.zones.pile];
			const [played] = hand(game.table, seat);
			game.press("play");
			game.judge(outcome);
			game.press("next");
			assert.equal(game.table.endReason, null);
			assert.equal(game.table.phase, "owing");
			assert.equal(game.table.lastCard.followSuit, "cone");
			game.press("draw");
			assert.equal(game.table.turnSeat, next);
			assert.equal(game.table.zones.pile.at(-1), played);
			assert.notEqual(hand(game.table, seat)[0], played);
			assert.equal(hand(game.table, seat).length, 1);
		}
	});

	it("2.18 a selection without aces still deals its four jokers", () => {
		const cards = lastCardQuestions.filter((record) => record.band !== "ace");
		const offer = resolveSelectedOffer({
			rule: rule(id),
			cards,
			areas: ["one"],
			seats: 2,
			answerSeconds: 120,
		});
		assert.deepEqual(offer.reasons, []);
		const { table } = fixture({ cards });
		assert.equal(
			Object.values(table.cardPlaces).filter((place) => place.kind === "joker")
				.length,
			4,
		);
	});

	it("2.19 caption settings do not change the game or its seed stream", () => {
		const on = fixture({ captionShown: true });
		const off = fixture({ captionShown: false });
		for (const game of [on, off]) {
			game.press("play");
			game.judge("right");
			game.press("next");
		}
		assert.deepEqual(on.table, off.table);
		assert.equal(rule(id).captionShown, true);
	});

	it("2.20 the last joker wins without opening a suit choice", () => {
		const game = fixture();
		game.arrange({ hands: [[joker], [cone]] });
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.equal(game.table.endReason, "empty-hand");
		assert.equal(game.table.lastCard.followSuit, "cone");
		assert.deepEqual(game.actions("nameSuit"), []);
	});

	it("2.22b a full hand trades for a card that fits by the top card\u2019s rank, as a play would", () => {
		const game = fixture();
		const [seat] = game.arrange({
			hands: [
				Array.from({ length: 12 }, (_, i) =>
					i % 2 ? leaf : ["number", "acorn"],
				),
				[leaf],
			],
			pile: [["king", "cone"]],
			stock: [["king", "leaf"]],
		});
		const [kingOfLeaves] = game.table.zones.deck;
		game.press("draw");
		assert.equal(hand(game.table, seat).at(-1), kingOfLeaves);
		assert.deepEqual(game.table.zones.deck, []);
	});

	it("2.22 a card of the top card\u2019s rank fits though its suit differs, and sets the suit to follow", () => {
		const game = fixture();
		const [seat, next] = game.arrange({
			hands: [
				[cone, leaf],
				[leaf, leaf],
			],
		});
		game.press("play");
		const top = game.table.cardPlaces[game.table.zones.pile.at(-1)];
		game.judge("right");
		game.press("next");
		const sameRank = hand(game.table, next).find(
			(id) => game.table.cardPlaces[id].rank === top.rank,
		);
		const other = hand(game.table, next).find((id) => id !== sameRank);
		// Give the next seat one leaf of the top card's rank and one of another rank.
		game.table.cardPlaces[other].rank = top.rank === "8" ? "9" : "8";
		if (!sameRank)
			game.table.cardPlaces[hand(game.table, next)[0]].rank = top.rank;
		const fitting = hand(game.table, next).find(
			(id) => game.table.cardPlaces[id].rank === top.rank,
		);
		assert.deepEqual(
			game.actions("play").map(({ id }) => id),
			[fitting],
		);
		game.press("play", { id: fitting });
		game.judge("wrong");
		assert.equal(game.table.lastCard.followSuit, "leaf");
		assert.equal(seat === next, false);
	});

	it("2.21 a search that still cannot play after the last draw ends the game by right answers", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[cone, leaf], [leaf]],
			stock: [leaf],
		});
		const { deckRebuildLimit } = game.table.rules.game;
		game.table.rebuilds = deckRebuildLimit - 1;
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("draw");
		assert.equal(game.table.endReason, "decks-spent");
		assert.ok(
			game.events.some(
				(event) => event.type === "deckEmptied" && event.decksLeft === 0,
			),
		);
		assert.equal(hand(game.table, next).length, 2);
	});

	it("2.21c a wrong answer that draws the last card of the last deck leaves a valid table that ends as the turn closes", () => {
		const game = fixture();
		game.arrange({ hands: [[cone, leaf], [leaf]], stock: [leaf] });
		const { deckRebuildLimit } = game.table.rules.game;
		game.table.rebuilds = deckRebuildLimit - 1;
		game.press("play");
		game.judge("wrong");
		assert.equal(game.table.phase, "judged");
		assert.equal(game.table.endReason, null);
		restoreLastCard(game);
		game.press("next");
		game.press("draw");
		assert.equal(game.table.endReason, "decks-spent");
	});

	it("2.21b a deck ends after its configured number of cards and the count of decks left falls by one", () => {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[cone, leaf], [leaf]],
			stock: [leaf],
		});
		const { deckRebuildLimit } = game.table.rules.game;
		game.table.rebuilds = 0;
		game.press("play");
		game.judge("right");
		game.press("next");
		game.press("draw");
		assert.equal(game.table.endReason, null);
		assert.ok(
			game.events.some(
				(event) =>
					event.type === "deckEmptied" &&
					event.decksLeft === deckRebuildLimit - 1,
			),
		);
		assert.equal(hand(game.table, next).length, 2);
		assert.equal(decksLeft(game.table), 1);
	});

	it("2.23 the seed chooses the starter over an empty pile, and the starter plays any card, whose suit is the first to follow", () => {
		const first = fixture({ seed: 17 }).table;
		assert.equal(first.lastCard.followSuit, null);
		assert.deepEqual(first.zones.pile, []);
		assert.deepEqual(first, fixture({ seed: 17 }).table);
		const openings = [17, 27, 41, 85, 93, 107].map(
			(seed) => fixture({ seed }).table,
		);
		assert.ok(openings.every((table) => table.lastCard.followSuit === null));
		assert.ok(new Set(openings.map((table) => table.starter)).size > 1);
		// every card of the starter's hand may open the pile, whatever its suit
		const game = fixture({ seed: 17 });
		const starterHand = hand(game.table, game.table.turnSeat);
		assert.deepEqual(
			game
				.actions("play")
				.map((action) => action.id)
				.sort(),
			[...starterHand].sort(),
		);
		const opener = game
			.actions("play")
			.find((action) => game.table.cardPlaces[action.id].kind !== "joker");
		game.press("play", { id: opener.id });
		// a missed first card still lies on the pile, so its suit is the one to follow
		game.judge("wrong");
		assert.equal(
			game.table.lastCard.followSuit,
			game.table.cardPlaces[opener.id].suit,
		);
	});

	it("L.A2 each suited special is illegal on every other suit", () => {
		for (const kind of special.filter((kind) => kind !== "joker"))
			for (const printed of suits) {
				for (const follow of suits.filter((suit) => suit !== printed)) {
					const game = fixture();
					const [seat] = game.arrange({
						hands: [
							[
								[kind, printed],
								["number", follow],
							],
							[cone],
						],
						follow,
					});
					const [blocked, legal] = hand(game.table, seat);
					assert.deepEqual(
						game.actions("play").map((action) => action.id),
						[legal],
					);
					const rejected = game.engine.applyTableAction(game.table, {
						type: "play",
						id: blocked,
						seat,
						now: 0,
						revision: 0,
						tableId: "slice",
					});
					assert.equal(rejected.table, game.table);
				}
			}
	});

	it("L.A3 Last card has one game and its primary standing counts right answers", () => {
		const game = fixture({ seats: 3 });
		const seats = game.arrange({
			hands: [[cone, leaf], [cone], [cone, leaf, leaf]],
		});
		const scene = tableSceneFor(game.table);
		assert.deepEqual(
			seats.map((seat) => scene.plates[seat].place),
			[1, 1, 1],
		);
		assert.deepEqual(
			seats.map((seat) => scene.plates[seat].keys[0]),
			[0, 0, 0],
		);
		const words = readSourceRecord(
			readFileSync(resolveSourceUrl("src/cloudforest/locales/rules.mjs")),
		);
		assert.doesNotMatch(JSON.stringify(words[id]), /\b(deals?|rounds?)\b/i);
		assert.equal(rule(id).length, undefined);
	});

	it("2.24 a king played last gives the next seat two cards before placing everyone", () => {
		const game = fixture({ seats: 3 });
		const [seat, next] = game.arrange({
			hands: [[["king", "cone"]], [cone], [cone]],
			stock: [leaf],
		});
		game.table.starter = seat;
		const [top] = game.table.zones.deck;
		game.press("play");
		game.judge("right");
		game.press("next");
		assert.deepEqual(game.table.finishingRound.reached, [seat]);
		game.press("draw");
		game.press("draw");
		assert.equal(hand(game.table, next)[1], top);
		assert.equal(hand(game.table, next).length, 3);
		finishRoundWithMisses(game);
		assert.equal(game.table.report.places[0].seat, seat);
		assert.equal(game.table.endReason, "empty-hand");
	});

	it("N074 a restored last king refills and gives both draws once before final places", () => {
		const game = fixture({ seats: 3 });
		const [seat, next, third] = game.arrange({
			hands: [[["king", "cone"]], [cone], [cone]],
			stock: [leaf],
		});
		game.table.starter = seat;
		const [top] = game.table.zones.deck;
		const before = [...hand(game.table, next)];
		game.press("play");
		game.judge("right");
		restoreLastCard(game);
		assert.deepEqual(game.table.zones.deck, [top]);
		assert.deepEqual(hand(game.table, next), before);
		const resumed = game.table;
		const [action] = game.actions("next");
		game.press("next");
		const draws = [];
		for (const count of [2, 1]) {
			assert.deepEqual(game.table.owed[next], [{ reason: "king", count }]);
			game.press("draw");
			draws.push(...game.events.filter((e) => e.type === "drew"));
		}
		assert.equal(draws[0].id, top);
		assert.deepEqual(hand(game.table, next), [
			...before,
			...draws.map((e) => e.id),
		]);
		finishRoundWithMisses(game);
		assert.equal(game.table.endReason, "empty-hand");
		assert.deepEqual(
			game.table.report.places.map((row) => [row.seat, row.place]),
			[
				[seat, 1],
				[next, 2],
				[third, 2],
			],
		);
		const repeated = game.engine.applyTableAction(game.table, {
			...action,
			tableId: resumed.tableId,
			revision: resumed.revision,
			now: 0,
		});
		assert.equal(repeated.table, game.table);
		assert.deepEqual(repeated.events, []);
	});

	it("N076 the drawn card binds the least-used question across areas after the last fresh play", () => {
		const areas = ["one", "two"];
		const cards = areas.flatMap((area) =>
			lastCardQuestions.map((q) => ({
				...q,
				id: area + "-" + q.id,
				area,
				rests_on: [area + "/" + q.id],
			})),
		);
		const game = fixture({ cards, areas });
		const [seat, next] = game.arrange({
			hands: [[cone, leaf], [leaf]],
			stock: [cone],
		});
		const [drawn] = game.table.zones.deck;
		const [old, missed, fresh] = cards.filter(
			(q) => q.area === "one" && q.band === "middle",
		);
		const other = cards.find((q) => q.area === "two" && q.band === "middle");
		const prior = [other, old, missed, other, missed];
		game.table.ledger = requireAdmissibleQuestions(
			[old, missed, fresh, other],
			prior.map((q) => ({
				questionId: q.id,
				outcome: q === old ? "right" : "wrong",
			})),
		);
		const [played, held] = hand(game.table, seat);
		game.table.cardQuestions = {
			[played]: fresh.id,
			[held]: fresh.id,
			[hand(game.table, next)[0]]: other.id,
		};
		game.press("play", { id: played });
		assert.equal(game.table.question.id, fresh.id);
		game.judge("right");
		game.press("next");
		game.press("draw");
		assert.equal(game.table.cardQuestions[drawn], old.id);
		game.press("play", { id: drawn });
		assert.equal(game.table.question.id, old.id);
		assert.deepEqual(
			game.table.ledger.attempts
				.filter((a) => a.questionId === old.id)
				.map((a) => a.outcome),
			["right", null],
		);
	});

	it("2.25 a saved right joker restores with its actor, suit choices and revision", () => {
		const game = fixture();
		game.arrange({ hands: [[joker, cone], [cone]] });
		game.press("play");
		assert.ok(game.engine.isCheckpointValid(structuredClone(game.table)));
		game.judge("right");
		assert.ok(game.engine.isCheckpointValid(structuredClone(game.table)));
		game.press("next");
		assert.equal(game.table.phase, "suit");
		assert.ok(
			game.engine.isCheckpointValid(JSON.parse(JSON.stringify(game.table))),
		);
		const corrupted = structuredClone(game.table);
		corrupted.lastCard.followSuit = "unknown";
		assert.equal(game.engine.isCheckpointValid(corrupted), false);
	});

	for (const [verdict, answer] of [
		[
			"wrong",
			(engine, table) =>
				act(engine, act(engine, table, "show").table, "mark", {
					outcome: "wrong",
				}),
		],
		["late", (engine, table) => act(engine, table, "clock", {}, ANSWER_MS)],
	]) {
		it(`a ${verdict} play leaves its card on the pile until the penalty is taken`, () => {
			const { engine, table } = startTable();
			const { seat, id } = engine
				.listLegalActions(table)
				.find((action) => action.type === "play");
			const opened = act(engine, table, "play", { id }).table;
			const judged = answer(engine, opened);
			assert.equal(judged.table.results.at(-1).outcome, verdict);
			assert.ok(!judged.events.some((e) => e.type === "drew"));
			const continued = act(engine, judged.table, "next").table;
			const drawn = act(engine, continued, "draw").table;
			assert.deepEqual(handOf(drawn, seat), [
				...handOf(table, seat).filter((card) => card !== id),
				continued.zones.deck[0],
			]);
			assert.equal(drawn.zones.pile.at(-1), id);
		});
	}

	it("a thirteen-card hand takes both cards after missing a king", () => {
		const game = fixture();
		const held = Array.from({ length: 12 }, (_, i) =>
			i % 2 ? leaf : ["number", "acorn"],
		);
		const [seat] = game.arrange({
			hands: [[["king", "cone"], ...held], [cone]],
			stock: [cone, leaf],
		});
		const before = [...hand(game.table, seat)],
			deck = [...game.table.zones.deck];
		game.press("play");
		game.judge("wrong");
		game.press("next");
		assert.deepEqual(game.table.owed[seat], [{ reason: "king", count: 2 }]);
		game.press("draw");
		game.press("draw");
		assert.deepEqual(hand(game.table, seat), [...before.slice(1), ...deck]);
		assert.ok(game.table.zones.pile.includes(before[0]));
	});

	it("missed answers are shown in play order", () => {
		const seed = 25;
		const { engine, table: opening } = startTable({
			seed,
			cards: makeQuestions({ perBand: 3 }),
		});
		let table = opening;
		const missedInPlay = [];
		for (let turn = 0; turn < 60 && !table.endReason; turn++) {
			// A missing fit requires a deck press.
			while (engine.listLegalActions(table).some(({ type }) => type === "draw"))
				table = act(engine, table, "draw").table;
			const plays = engine
				.listLegalActions(table)
				.filter(({ type }) => type === "play");
			table = act(engine, table, "play", {
				id: plays[(seed + turn) % plays.length].id,
			}).table;
			table = act(engine, table, "show").table;
			const outcome = turn < 2 ? "wrong" : "right";
			const judged = act(engine, table, "mark", { outcome });
			if (outcome === "wrong") {
				const { id, seat } = judged.events.find(
					(event) => event.type === "verdict",
				).seatOutcomes[0];
				missedInPlay.push({ id, seat });
			}
			table = finishChoice(engine, act(engine, judged.table, "next").table);
		}
		assert.equal(table.endReason, "empty-hand");
		assert.equal(missedInPlay.length, 2);
		assert.deepEqual(
			table.report.misses.map(({ id, seat }) => ({ id, seat })),
			missedInPlay,
		);
	});

	it("reload rejects a pick-mode question shown before any verdict", async () => {
		const { engine, table } = startTable({ way: "pick" });
		const opened = act(engine, table, "play").table;
		const impossible = {
			...opened,
			phase: "shown",
			answerLeftMs: null,
			question: { ...opened.question, revealed: true },
		};
		const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
		assert.equal(restored.table?.phase ?? null, null);
	});

	it("reload rejects a right verdict whose confirmed choice was wrong", async () => {
		const { engine, table } = startTable({ way: "pick" });
		const opened = act(engine, table, "play").table;
		const picked = act(engine, opened, "pick", { choice: "answer" }).table;
		const judged = act(engine, picked, "confirm").table;
		const picks = ["first-distractor"];
		const impossible = {
			...judged,
			question: { ...judged.question, picks },
			results: [{ ...judged.results[0], picks }],
		};
		const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
		assert.equal(restored.table?.results[0]?.outcome ?? null, null);
	});

	it("reload rejects an unfinished table with a nonacting seat already out of cards", async () => {
		const { engine, table } = startTable({ seatCount: 4 });
		const other = table.seats.find(({ id }) => id !== table.turnSeat).id;
		const hand = `hand:${other}`;
		const impossible = {
			...table,
			zones: {
				...table.zones,
				[hand]: [],
				deck: [...table.zones.deck, ...table.zones[hand]],
			},
		};
		const restored = await keeperFor(impossible, engine).loadPlayCheckpoint();
		assert.equal(restored.table?.phase ?? null, null);
	});

	it("reload rejects a queen choice assigned to a different seat from the player who answered", async () => {
		let engine, table, queen;
		for (let seed = 0; seed < 64 && !queen; seed++) {
			({ engine, table } = startTable({ seed, seatCount: 4 }));
			queen = engine
				.listLegalActions(table)
				.find(
					(a) => a.type === "play" && table.cardPlaces[a.id].kind === "queen",
				);
		}
		const opened = act(engine, table, "play", { id: queen.id }).table;
		const shown = act(engine, opened, "show").table;
		const judged = act(engine, shown, "mark", { outcome: "right" }).table;
		const remove = act(engine, judged, "next").table;
		assert.equal(remove.phase, "remove");
		assert.equal(remove.turnSeat, table.turnSeat);
		const other = table.seats.find((s) => s.id !== table.turnSeat).id;
		const restored = await keeperFor(
			{ ...remove, turnSeat: other },
			engine,
		).loadPlayCheckpoint();
		assert.equal(restored.table?.turnSeat ?? null, null);
	});

	it("reload preserves a valid table after a new clock origin and fractional ticks", async () => {
		const cards = makeQuestions({ bands: ["low"], perBand: 1 });
		const { engine, table: opening } = startTable({ cards });
		const firstSeatTime = 300_000;
		const ordinary = engine
			.listLegalActions(opening)
			.find(
				(a) => a.type === "play" && opening.cardPlaces[a.id].kind === "number",
			);
		const nextSeat = opening.seats.find((s) => s.id !== opening.turnSeat).id;
		const opened = act(
			engine,
			opening,
			"play",
			{ id: ordinary.id },
			firstSeatTime,
		).table;
		const shown = act(engine, opened, "show").table;
		const judged = act(engine, shown, "mark", { outcome: "right" }).table;
		const changeover = act(engine, judged, "next").table;
		const keeper = keeperFor(changeover, engine);
		let { table } = await keeper.loadPlayCheckpoint();
		assert.equal(table?.turnSeat, nextSeat);
		const resume = await keeper.saveCheckpointTransition(table, () =>
			act(engine, table, "resume", {}, 0),
		);
		table = resume.table;
		for (let second = 1; second <= 7; second++) {
			const tick = await keeper.saveCheckpointTransition(table, () =>
				act(engine, table, "clock", {}, second * 1000.1),
			);
			table = tick.table;
		}
		const paused = await keeper.saveCheckpointTransition(table, () =>
			act(engine, table, "pause"),
		);
		assert.equal(
			keeper.readCurrentCheckpoint().revision,
			paused.table.revision,
		);
		const restored = await keeper.loadPlayCheckpoint();
		assert.equal(restored.table?.turnSeat, nextSeat);
	});

	it("reload holds a legitimately revealed spoken question behind pause", async () => {
		const { engine, table } = startTable({ way: "aloud" });
		const opened = act(engine, table, "play").table;
		const shown = act(engine, opened, "show").table;
		const restored = await keeperFor(shown, engine).loadPlayCheckpoint();
		assert.equal(restored.table?.phase, "shown");
		assert.deepEqual(restored.table.covers, ["pause"]);
		const resumed = act(engine, restored.table, "resume").table;
		assert.deepEqual(
			engine
				.listLegalActions(resumed)
				.filter(({ type }) => type === "mark")
				.map(({ outcome }) => outcome),
			["right", "wrong"],
		);
	});
});

describe("Restoring the suit to follow", () => {
	it("S1.10 an empty v17 pile restores only with no suit to follow", async () => {
		const { engine, table } = startTable({ seed: 17 });
		for (const suit of [...suits, "obsolete", null]) {
			const old = {
				...table,
				lastCard: { ...table.lastCard, followSuit: suit },
			};
			const restored = await keeperFor(old, engine).loadPlayCheckpoint();
			if (suit === null)
				assert.equal(restored.table?.lastCard.followSuit, null);
			else assert.equal(restored.table, null);
		}
	});
	for (const phase of ["shown", "judged"]) {
		const title =
			phase === "shown" ? "shown opening questions" : "judged opening jokers";
		it("restores " + title + " before a suit has been decided", async () => {
			let restoredCount = 0,
				expectedJokerSaves = 0;
			for (let seed = 0; seed < 20; seed++) {
				const { engine, table } = startTable({ seed });
				expectedJokerSaves +=
					2 *
					handOf(table).filter((id) => table.cardPlaces[id].kind === "joker")
						.length;
				for (const { id } of engine
					.listLegalActions(table)
					.filter((action) => action.type === "play")) {
					if (phase === "judged" && table.cardPlaces[id].kind !== "joker")
						continue;
					const opened = act(engine, table, "play", { id }).table;
					const shown = act(engine, opened, "show").table;
					const saves =
						phase === "shown"
							? [shown]
							: ["right", "wrong"].map(
									(outcome) => act(engine, shown, "mark", { outcome }).table,
								);
					for (const save of saves) {
						const restored = await keeperFor(save, engine).loadPlayCheckpoint();
						assert.equal(
							restored.table?.phase,
							phase,
							"seed " + seed + ", " + id,
						);
						assert.equal(restored.table.lastCard.followSuit, null);
						assert.deepEqual(restored.table.question, save.question);
						assert.deepEqual(restored.table.zones.pile, [id]);
						assert.equal(engine.isCheckpointValid(save), true);
						restoredCount++;
						const resumed = act(engine, restored.table, "resume").table;
						assert.deepEqual(
							engine.listLegalActions(resumed),
							engine.listLegalActions(save),
						);
					}
				}
			}
			assert.equal(restoredCount, phase === "shown" ? 120 : expectedJokerSaves);
		});
	}
	it("S1.11 a settled suited play requires a suit to follow", async () => {
		for (const seed of [17, 8]) {
			const { engine, table } = startTable({ seed, seatCount: 4 });
			const { id } = engine
				.listLegalActions(table)
				.find(
					(a) => a.type === "play" && table.cardPlaces[a.id].kind === "number",
				);
			const opened = act(engine, table, "play", { id }).table;
			const shown = act(engine, opened, "show").table;
			const judged = act(engine, shown, "mark", { outcome: "right" }).table;
			for (const settled of [judged, act(engine, judged, "next").table]) {
				const broken = {
					...settled,
					lastCard: { ...settled.lastCard, followSuit: null },
				};
				assert.equal(
					(await keeperFor(broken, engine).loadPlayCheckpoint()).table,
					null,
				);
				assert.equal(engine.isCheckpointValid(settled), true);
			}
		}
	});
});
