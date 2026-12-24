// Last card rules driven through accepted actions. (part 1)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { calculateTextOrder } from "../../../../scripts/shared/repository/calculate-text-order.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { countDecksLeft as decksLeft } from "../../../../src/cloudforest/engine/count-decks-left.mjs";
import { resolveSelectedOffer } from "../../../../src/cloudforest/engine/offer.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import {
	cone,
	finishRoundWithMisses,
	id,
	joker,
	leaf,
	playRightAndAdvance,
	restoreLastCard,
	special,
	suits,
} from "../../../fixtures/cloudforest/game-last-card-fixture.mjs";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	lastCardTable as fixture,
	hand,
	lastCardQuestions,
	rule,
} from "../../../fixtures/cloudforest/sheet-table.mjs";

const drawFromSpentDeck = (lastDeck) => {
	const game = fixture();
	const [, next] = game.arrange({
		hands: [[cone, leaf], [leaf]],
		stock: [leaf],
	});
	const { deckCount } = game.table.rules.game;
	game.table.rebuilds = lastDeck ? deckCount - 1 : 0;
	game.press("play");
	game.judge("right");
	game.press("next");
	game.press("draw");
	return { game, next, deckCount };
};

const DEALS_ROUNDS_PATTERN = /\b(deals?|rounds?)\b/i;

it("restores a wrong special with a refilled penalty and keeps the original suit through Next", () => {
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
		game.table.results.map(({ id: targetId, seat: targetSeat, outcome }) => [
			targetId,
			targetSeat,
			outcome,
		]),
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

it("a missed ace owes one draw before the reversed turn reaches the third seat", () => {
	const game = fixture({ seats: 3 });
	const [seat, other, next] = game.arrange({
		hands: [[["ace", "cone"], leaf], [cone], [cone]],
		stock: [leaf, cone],
		direction: -1,
	});
	const [played, retained] = hand(game.table, seat);
	const [owedCard, remaining] = game.table.zones.deck;
	const otherHand = [...hand(game.table, other)];
	const nextHand = [...hand(game.table, next)];
	game.press("play", { id: played });
	game.judge("wrong");
	game.press("next");
	const completed = game.table.completedTurns;
	assert.equal(game.table.phase, "owing");
	assert.equal(game.table.turnSeat, seat);
	assert.deepEqual(
		game.actions("draw").map(({ seat: drawer }) => drawer),
		[seat],
	);
	assert.equal(game.table.owed[seat][0].count, 1);
	game.press("draw");
	assert.equal(game.table.turnSeat, next);
	assert.equal(game.table.completedTurns, completed + 1);
	assert.deepEqual(game.table.owed[seat], []);
	assert.deepEqual(hand(game.table, seat), [retained, owedCard]);
	assert.deepEqual(hand(game.table, other), otherHand);
	assert.deepEqual(hand(game.table, next), nextHand);
	assert.deepEqual(game.table.zones.deck, [remaining]);
	assert.equal(game.table.zones.pile.at(-1), played);
	assert.deepEqual(
		game.events
			.filter(({ type }) => type === "drew")
			.map(({ seat: drawer, id: cardId }) => [drawer, cardId]),
		[[seat, owedCard]],
	);
	assert.equal(game.table.lastCard.direction, -1);
});

it("the empty hand wins and equally ranked seats share second before fourth", () => {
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

it("a miss on the last card draws a new card and keeps the turn legal", () => {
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

it("a selection without aces still deals its four jokers", () => {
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

it("caption settings do not change the game or its seed stream", () => {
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

it("the last joker wins without opening a suit choice", () => {
	const game = fixture();
	game.arrange({ hands: [[joker], [cone]] });
	playRightAndAdvance(game);
	assert.equal(game.table.endReason, "empty-hand");
	assert.equal(game.table.lastCard.followSuit, "cone");
	assert.deepEqual(game.actions("nameSuit"), []);
});

it("a full hand trades for a card that fits by the top card\u2019s rank, as a play would", () => {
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

it("a card of the top card\u2019s rank fits though its suit differs, and sets the suit to follow", () => {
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
		(targetId) => game.table.cardPlaces[targetId].rank === top.rank,
	);
	const other = hand(game.table, next).find(
		(targetId) => targetId !== sameRank,
	);
	// Give the next seat one leaf of the top card's rank and one of another rank.
	game.table.cardPlaces[other].rank = top.rank === "8" ? "9" : "8";
	if (!sameRank)
		game.table.cardPlaces[hand(game.table, next)[0]].rank = top.rank;
	const fitting = hand(game.table, next).find(
		(targetId) => game.table.cardPlaces[targetId].rank === top.rank,
	);
	assert.deepEqual(
		game.actions("play").map(({ id: targetId }) => targetId),
		[fitting],
	);
	game.press("play", { id: fitting });
	game.judge("wrong");
	assert.equal(game.table.lastCard.followSuit, "leaf");
	assert.equal(seat === next, false);
});

it("a search that still cannot play after the last draw ends the game by right answers", () => {
	const { game, next } = drawFromSpentDeck(true);
	assert.equal(game.table.endReason, "decks-spent");
	assert.ok(
		game.events.some(
			(event) => event.type === "deckEmptied" && event.decksLeft === 0,
		),
	);
	assert.equal(hand(game.table, next).length, 2);
});

it("a wrong answer that draws the last card of the last deck leaves a valid table that ends as the turn closes", () => {
	const game = fixture();
	game.arrange({ hands: [[cone, leaf], [leaf]], stock: [leaf] });
	const { deckCount } = game.table.rules.game;
	game.table.rebuilds = deckCount - 1;
	game.press("play");
	game.judge("wrong");
	assert.equal(game.table.phase, "judged");
	assert.equal(game.table.endReason, null);
	restoreLastCard(game);
	game.press("next");
	game.press("draw");
	assert.equal(game.table.endReason, "decks-spent");
});

it("a deck ends after its configured number of cards and the count of decks left falls by one", () => {
	const { game, next, deckCount } = drawFromSpentDeck(false);
	assert.equal(game.table.endReason, null);
	assert.ok(
		game.events.some(
			(event) =>
				event.type === "deckEmptied" && event.decksLeft === deckCount - 1,
		),
	);
	assert.equal(hand(game.table, next).length, 2);
	assert.equal(decksLeft(game.table), 1);
});

it("the seed chooses the starter over an empty pile, and the starter plays any card, whose suit is the first to follow", () => {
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
		[...starterHand].sort(calculateTextOrder),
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

it("each suited special is illegal on every other suit", () => {
	for (const kind of special.filter((cardKind) => cardKind !== "joker"))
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

it("Last card has one game and its primary standing counts right answers", () => {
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
	const { win, ...otherWords } = words[id];
	assert.ok(
		win.includes(
			"Every seat that has not played in the current round plays once, in the current direction.",
		),
	);
	assert.doesNotMatch(JSON.stringify(otherWords), DEALS_ROUNDS_PATTERN);
	assert.equal(rule(id).length, undefined);
});
