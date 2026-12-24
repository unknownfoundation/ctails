// Drive the Last card rules through accepted actions and an injected clock.
import assert from "node:assert/strict";
import { it } from "node:test";
import { requireAdmissibleQuestions } from "../../../../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import {
	cone,
	joker,
	leaf,
	playRightAndAdvance,
	restoreLastCard,
	special,
	suits,
} from "../../../../../../fixtures/cloudforest/game-last-card-fixture.mjs";
import { tableSceneFor } from "../../../../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	lastCardTable as fixture,
	hand,
	lastCardQuestions,
} from "../../../../../../fixtures/cloudforest/sheet-table.mjs";

const fullHandAwaitingSuit = (stock) => {
	const game = fixture();
	// A right joker names the suit and leaves no rank to match, so the leaves cannot fit by rank either.
	const [, next] = game.arrange({
		hands: [
			[joker, leaf],
			Array.from({ length: 12 }, (_, i) =>
				i % 2 ? leaf : ["number", "acorn"],
			),
		],
		stock,
	});
	return { game, next, before: [...hand(game.table, next)] };
};

const nameConeAndDraw = ({ game, next, before, top }) => {
	playRightAndAdvance(game);
	game.press("nameSuit", { suit: "cone" });
	assert.deepEqual(
		game.actions("draw").map(({ seat }) => seat),
		[next],
	);
	game.press("draw");
	assert.deepEqual(hand(game.table, next), [...before, top]);
};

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
		playRightAndAdvance(game);
		game.press("draw");
		assert.deepEqual(hand(game.table, next), [...before, stock[0]]);
		game.press("draw");
		assert.deepEqual(hand(game.table, next), [...before, ...stock.slice(0, 2)]);
		assert.deepEqual(game.table.zones.deck, stock.slice(2));
		assert.equal(
			game.events.filter((event) => event.type === "drew").length,
			1,
		);
	}
});

it("a full hand with no playable card draws successive cards and keeps the suit", () => {
	const { game, next, before } = fullHandAwaitingSuit([leaf, cone]);
	const [top, fit] = game.table.zones.deck;
	nameConeAndDraw({ game, next, before, top: top });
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
	const { game, next, before } = fullHandAwaitingSuit([leaf]);
	const stock = [...game.table.zones.deck];
	nameConeAndDraw({ game, next, before, top: stock[0] });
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

it("the seat that plays the ordinary card answers its question", () => {
	const game = fixture();
	const seat = game.table.turnSeat;
	game.press("play");
	assert.deepEqual(game.table.question.seats, [seat]);
});

it("a right answer leaves the other card and draws no penalty", () => {
	const game = fixture();
	const [seat] = game.arrange({
		hands: [[cone, leaf], [cone]],
		stock: [leaf],
	});
	const [, kept] = hand(game.table, seat);
	const stock = [...game.table.zones.deck];
	playRightAndAdvance(game);
	assert.deepEqual(hand(game.table, seat), [kept]);
	assert.deepEqual(game.table.zones.deck, stock);
});

it("on a wrong or late ordinary answer the played card stays on the pile, the player takes the top and follows its suit", () => {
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

it("a missed king takes two cards and another missed special takes one, keeping suit and direction", () => {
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
		const [, retained] = hand(game.table, seat);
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
		assert.deepEqual(
			hand(game.table, seat),
			kind === "king" ? [retained, top, second] : [retained, top],
		);
	}
});

it("a seat with no card that fits draws until one fits, and an unfit draw keeps the turn", () => {
	const game = fixture();
	const [, next] = game.arrange({
		hands: [[cone, cone], [leaf]],
		stock: [leaf],
		reserve: [cone, leaf],
	});
	const [oldTop] = game.table.zones.deck;
	playRightAndAdvance(game);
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
	playRightAndAdvance(game);
	assert.equal(game.table.completedTurns, before + 1);
});

it("a drawn card that fits stays in the turn and can be played at once", () => {
	const game = fixture();
	const [, next] = game.arrange({
		hands: [[cone, leaf], [leaf]],
		stock: [cone],
		reserve: [leaf],
	});
	const [fit] = game.table.zones.deck;
	playRightAndAdvance(game);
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

it("an empty draw pile lays a fitting card and keeps the table live", () => {
	const game = fixture();
	const [, next] = game.arrange({ hands: [[cone, leaf], [leaf]] });
	playRightAndAdvance(game);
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

it("a right jack skips one seat, returning to the same player at two seats", () => {
	for (const seatCount of [2, 3, 4])
		for (const direction of [1, -1]) {
			const game = fixture({ seats: seatCount });
			const seats = game.arrange({
				hands: [
					[["jack", "cone"], cone],
					...Array.from({ length: seatCount - 1 }, () => [cone]),
				],
				direction,
			});
			const skipped = direction === 1 ? 2 : seatCount - 2;
			const expected = seats[seatCount === 2 ? 0 : skipped];
			playRightAndAdvance(game);
			assert.equal(game.table.turnSeat, expected);
			assert.equal(game.actions("play")[0].seat, expected);
		}
});

it("the actor chooses which extra card leaves and the queen stays on the pile", () => {
	const game = fixture();
	const [seat] = game.arrange({
		hands: [[["queen", "cone"], leaf, cone], [cone]],
	});
	const [queen, kept, removed] = hand(game.table, seat);
	playRightAndAdvance(game);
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

it("a queen alone wins without an extra choice", () => {
	const game = fixture();
	const [seat] = game.arrange({ hands: [[["queen", "cone"]], [cone]] });
	playRightAndAdvance(game);
	assert.equal(game.table.endReason, "empty-hand");
	assert.equal(game.table.report.places[0].seat, seat);
	assert.deepEqual(game.actions("remove"), []);
});

it("a king refills a short pile and gives the next seat two draws", () => {
	for (const stock of [[leaf], []]) {
		const game = fixture();
		const [, next] = game.arrange({
			hands: [[["king", "cone"], leaf], [cone]],
			stock,
		});
		const expected = [...hand(game.table, next), ...game.table.zones.deck];
		playRightAndAdvance(game);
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

it("a king draws two cards even when the next question pass contains one", () => {
	const game = fixture();
	const [, next] = game.arrange({
		hands: [[["king", "cone"], leaf], [cone]],
	});
	const question = lastCardQuestions.find(({ band }) => band === "court");
	game.table.ledger = requireAdmissibleQuestions([question]);
	for (const id of Object.keys(game.table.cardQuestions))
		game.table.cardQuestions[id] = question.id;
	const held = [...hand(game.table, next)];
	playRightAndAdvance(game);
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

it("a right ace reverses the direction either way", () => {
	for (const direction of [1, -1]) {
		const game = fixture({ seats: 3 });
		const seats = game.arrange({
			hands: [[["ace", "cone"], leaf], [cone], [cone]],
			direction,
		});
		playRightAndAdvance(game);
		assert.equal(game.table.lastCard.direction, -direction);
		assert.equal(game.table.turnSeat, seats[direction === 1 ? 2 : 1]);
	}
});

it("at two seats the ace player acts again", () => {
	const game = fixture();
	const [seat] = game.arrange({ hands: [[["ace", "cone"], cone], [cone]] });
	playRightAndAdvance(game);
	assert.equal(game.table.turnSeat, seat);
	assert.equal(game.actions("play")[0].seat, seat);
});

it("the four jokers have distinct pictures and a ready joker fits each suit", () => {
	for (const follow of suits) {
		const game = fixture();
		const jokers = Object.values(game.table.cardPlaces ?? {}).filter(
			(place) => place.kind === "joker",
		);
		assert.deepEqual(jokers.map((place) => place.artId).sort(), [
			"crow",
			"firefly",
			"ladybird",
			"moth",
		]);
		const [seat] = game.arrange({ hands: [[joker], [cone]], follow });
		assert.deepEqual(
			game.actions("play").map((action) => action.id),
			hand(game.table, seat),
		);
	}
});

it("Last card opens with six cards per seat and an empty pile at every allowed seat count", () => {
	for (const count of [2, 3, 4]) {
		const drawn = new Set();
		for (let seed = 0; seed < 32; seed++) {
			const match = fixture({ seats: count, seed });
			drawn.add(match.table.starter);
			const scene = tableSceneFor(
				match.table,
				match.engine.listLegalActions(match.table),
				match.events,
			);
			assert.deepEqual(
				Object.entries(scene.plates)
					.filter(([, plate]) => plate.gold)
					.map(([id]) => id),
				[match.table.starter],
			);
		}
		assert.equal(drawn.size, count);
		const game = fixture({ seats: count });
		assert.equal(game.table.seats.length, count);
		assert.deepEqual(
			game.table.seats.map(({ id }) => hand(game.table, id).length),
			Array(count).fill(6),
		);
		assert.deepEqual(game.table.zones.pile, []);
		assert.equal(game.table.lastCard.followSuit, null);
		assert.ok(game.table.seats.some(({ id }) => id === game.table.turnSeat));
		assert.ok(
			game.actions("play").every(({ seat }) => seat === game.table.turnSeat),
		);
	}
});

it("a counted Leaf 7 allows a Leaf, a different-suit 7 and a Joker, but no unrelated card", () => {
	for (const index of [0, 1, 2]) {
		const game = fixture();
		const [seat] = game.arrange({
			follow: "leaf",
			pile: [["number", "leaf", undefined, "7"]],
			hands: [
				[
					["number", "leaf", undefined, "3"],
					["number", "acorn", undefined, "7"],
					joker,
					["number", "cone", undefined, "4"],
				],
				[cone],
			],
		});
		const held = hand(game.table, seat);
		assert.deepEqual(
			game.actions("play").map((action) => action.id),
			held.slice(0, 3),
		);
		game.press("play", { id: held[index] });
		assert.equal(game.table.question.placeId, held[index]);
	}
});
