// A scene follows the physical card and the next legal press through a whole turn.
import { writeBoardViews } from "../../../../../../src/cloudforest/adapters/board-script.mjs";
import { PILE_LAYER_COUNT } from "../../../../../../src/cloudforest/config/table-motion.mjs";
import { buildSceneOf as sceneOf } from "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { buildSceneCues } from "../../../../../../src/cloudforest/features/table/managers/scene-sound.mjs";

import assert from "node:assert/strict";
import { it } from "node:test";
import { lastCardGame } from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import {
	buildTableScene as buildSceneOf,
	buildTableScene,
} from "../../../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import {
	applyCoverChange,
	applyElapsedTime,
	buildInitialTime,
} from "../../../../../../src/cloudforest/features/table/engine/table-time.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	game,
	lastCardQuestions,
	lastCardTable,
	shared,
} from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	storeFixture,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";

const scene = (match, shouldShowCardCaptions = true) =>
	buildSceneOf(match.table, match.events, {
		pileLayerCount: PILE_LAYER_COUNT,
		actions: match.engine.listLegalActions(match.table),
		rule: lastCardGame,
		variants: shared.owlVariants,
		shouldShowCardCaptions,
	});
it("a missed seven marks the deck for the mover and hands the next seat a playable focus", () => {
	const match = lastCardTable({ seats: 3 });
	const [a, b] = match.arrange({
		hands: [
			[["number", "leaf"]],
			[
				["number", "leaf"],
				["number", "leaf"],
			],
			[["number", "cone"]],
		],
		stock: [
			["number", "leaf"],
			["number", "cone"],
		],
		follow: null,
	});
	const id = match.table.zones[`hand:${a}`][0];
	const seven = Object.values(match.table.cardPlaces).find(
		(targetCard) => targetCard.rank === "7" && targetCard.suit === "leaf",
	);
	if (seven.id !== id) {
		const pile = match.table.zones.pile;
		pile[pile.indexOf(seven.id)] = id;
		match.table.zones[`hand:${a}`][0] = seven.id;
		match.table.cardQuestions[seven.id] = match.table.cardQuestions[id];
		delete match.table.cardQuestions[id];
	}
	assert.equal(scene(match).followMark, null);
	match.press("play", { id: seven.id });
	assert.deepEqual(scene(match).moves, [
		{ kind: "play", card: seven.id, from: `hand:${a}`, to: "pile" },
	]);
	match.judge("wrong");
	match.press("next");
	assert.equal(scene(match).followMark, null);
	assert.equal(scene(match).deckArrow, true);
	assert.equal(scene(match).owl.key, "take.penalty");
	const card = match.table.zones.deck[0];
	match.press("draw");
	assert.deepEqual(scene(match).moves, [
		{ kind: "take", card, from: "deck", to: `hand:${a}` },
	]);
	assert.equal(match.table.turnSeat, b);
	assert.equal(scene(match).deckArrow, false);
	assert.equal(match.actions("play").length, 2);
	assert.equal(scene(match).focus, match.actions("play")[0].id);
	assert.equal(scene(match).plates[a].rightAnswers, 0);
	assert.equal(scene(match).plates[a].missedAnswers, 1);
});

it("a king marks the last card, rebuilds after landing and restores the one outstanding press", async () => {
	const match = lastCardTable({ seats: 3 });
	const [a, b] = match.arrange({
		hands: [
			[
				["king", "leaf"],
				["number", "cone"],
			],
			[["number", "leaf"]],
			[["number", "cone"]],
		],
		stock: [["number", "leaf"]],
		follow: null,
	});
	match.press("play", { id: match.table.zones[`hand:${a}`][0] });
	match.judge("right");
	match.press("next");
	assert.equal(match.table.owed[b][0].count, 2);
	assert.equal(scene(match).owl.key, "take.king");
	assert.equal(scene(match).deckArrow, true);
	assert.deepEqual(scene(match).deck, { shown: true, count: 1 });
	match.press("draw");
	assert.deepEqual(
		scene(match).moves.map((move) => move.kind),
		["take", "gather", "lay"],
	);
	const keeper = buildCheckpointStore({
		store: storeFixture(),
		exclusive: (fn) => fn(),
	});
	await keeper.saveCheckpointTransition(null, {
		table: match.table,
		events: match.events,
	});
	const { table } = await keeper.loadPlayCheckpoint(
		match.engine.isCheckpointValid,
	);
	assert.deepEqual(table.covers, ["pause"]);
	assert.deepEqual(table.zones.deck, match.table.zones.deck);
	match.loadPlayCheckpoint(table);
	match.press("resume");
	assert.equal(scene(match).deckArrow, true);
	match.press("draw");
	assert.deepEqual(match.table.owed[b], []);
	assert.ok(match.actions("play").length || match.actions("draw").length);
});
it("a missed King of Leaf over the King of Cone keeps Cone on the top card", () => {
	const match = lastCardTable();
	match.arrange({
		hands: [
			[
				["king", "leaf"],
				["number", "leaf"],
			],
			[["number", "cone"]],
		],
		stock: [
			["number", "cone"],
			["number", "leaf"],
		],
		pile: [["king", "cone"]],
	});
	assert.equal(scene(match).followMark, null);
	match.press("play");
	match.judge("wrong");
	match.press("next");
	const top = match.table.cardPlaces[scene(match).pile.at(-1)];
	assert.deepEqual(
		[top.kind, top.suit, scene(match).followMark],
		["king", "leaf", "cone"],
	);
	assert.equal(scene(match).deckArrow, true);
});

it("playing a joker as a winning last card leaves the earlier suit for the finishing round", () => {
	const match = lastCardTable();
	const [first, second] = match.arrange({
		hands: [[["joker"]], [["number", "cone"]]],
		stock: [["number", "leaf"]],
	});
	match.table.starter = first;
	match.table.lastCard.playedSeats = [first];
	match.press("play");
	match.judge("right");
	match.press("next");
	assert.equal(match.table.turnSeat, second);
	assert.deepEqual(match.table.finishingRound.reached, [first]);
	assert.equal(scene(match).followMark, "cone");
});

it("only the suit controls stay live while a joker waits for its suit", () => {
	const match = lastCardTable();
	match.arrange({
		hands: [[["joker"], ["number", "leaf"]], [["number", "leaf"]]],
	});
	match.press("play");
	match.judge("right");
	match.press("next");
	assert.equal(match.table.phase, "suit");
	assert.equal(scene(match).handsInert, true);
	assert.equal(scene(match).followMark, "cone");
	match.press("nameSuit", { suit: "leaf" });
	assert.equal(scene(match).followMark, "leaf");
	assert.equal(match.table.lastCard.followSuit, "leaf");
	assert.equal(scene(match).handsInert, false);
});
it("a search marks a stocked deck to the player without a fit", () => {
	const match = lastCardTable();
	const [_seat] = match.arrange({
		hands: [[["number", "leaf"]], [["number", "cone"]]],
		stock: [
			["number", "leaf"],
			["number", "cone"],
		],
		follow: "cone",
	});
	assert.equal(scene(match).deckArrow, true);
});
it("the same owl line advances one variant at the next completed turn", () => {
	const match = lastCardTable();
	const first = scene(match).owl;
	match.table.completedTurns++;
	const next = scene(match).owl;
	assert.equal(next.key, first.key);
	const lines = shared.owlVariants[first.key];
	assert.ok(lines.length > 1);
	assert.equal(next.index, (first.index + 1) % lines.length);
});
it("engine checkpoints contain the format and data fingerprint, and leave the owl to the page", () => {
	const { table } = lastCardTable();
	assert.equal(table.v, 20);
	assert.equal(table.fingerprint, "slice");
	assert.equal(Object.hasOwn(table, "owl"), false);
});
it("Ladder offers play for every fitting card", () => {
	const match = game({ id: "ladder", seats: 2, length: 5 });
	assert.deepEqual(
		match.actions("play").map((action) => action.id),
		match.table.zones[`hand:${match.table.turnSeat}`],
	);
	assert.deepEqual(match.actions("choose"), []);
});
it("the scene supplies the plate, question, turn and cover to their readers", () => {
	const match = lastCardTable({ seats: 3 });
	const a = match.table.turnSeat,
		b = match.table.seats.find((row) => row.id !== a).id;
	const card = match.actions("play")[0].id;
	const opening = scene(match);
	assert.ok(opening.controls.some(({ target }) => target === card));
	assert.ok(opening.lit.includes(card));
	assert.ok(opening.lit.includes(`plate:${match.table.turnSeat}`));
	assert.equal(opening.plates[match.table.turnSeat].gold, true);
	assert.equal(opening.questionWindow, "closed");
	match.press("play", { id: card });
	assert.equal(scene(match).questionWindow, "question");
	match.press("pause");
	const paused = scene(match);
	assert.equal(paused.owlCover.key, "cover.pause");
	assert.equal(paused.questionWindow, "closed");
	assert.ok(Object.values(paused.plates).every((plate) => !plate.gold));
	assert.deepEqual(scene(match).owlCover, paused.owlCover);
	match.press("resume");
	match.judge("right");
	const verdict = scene(match);
	assert.equal(verdict.questionWindow, "verdict");
	assert.equal(verdict.plates[match.table.turnSeat].rightAnswers, 1);
	assert.ok(verdict.pile.length <= 8 && verdict.pile.at(-1) === card);
	assert.notEqual(verdict.plates[a].keys[0], verdict.plates[b].keys[0]);
});
// Exercise the table as it is presented to a player.

for (const id of ["ladder", "last-card", "collect"])
	it(
		id +
			" reads the physical deck, plate and captions without changing the table",
		() => {
			const match = game({ id, seats: 2, length: 5 });
			const t = match.table,
				before = structuredClone(t),
				tableScene = tableSceneFor(t);
			assert.deepEqual(t, before);
			assert.equal(tableScene.deck.count, t.zones.deck.length);
			for (const seat of t.seats) {
				const plate = tableScene.plates[seat.id];
				assert.equal(plate.rightAnswers, 0);
				if (t.collect)
					assert.deepEqual(plate.aimEntries, t.collect.aims[seat.id]);
				else
					for (const card of t.zones[`hand:${seat.id}`])
						assert.equal(
							tableScene.captions[card],
							t.ledger.questions[t.cardQuestions[card]].area,
						);
			}
			if (!t.collect) {
				match.playCard();
				const asked = match.table;
				assert.equal(
					tableSceneFor(asked).captions[asked.question.placeId],
					asked.ledger.questions[asked.question.id].area,
				);
			}
		},
	);

it("emits warning, count and late cues only while the answer clock runs", () => {
	const trace = [];
	const match = lastCardTable();
	const position = {
		...buildInitialTime(0, []),
		question: { id: "question" },
		answerLeftMs: 120000,
		signalSeconds: [30],
		rules: {
			shared: { timer: { lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] } },
		},
	};
	const step = (now) =>
		trace.push(
			...buildSceneCues(match.table, applyElapsedTime(position, now), null).map(
				(cue) => cue.name,
			),
		);
	step(89000);
	assert.deepEqual(trace, []);
	step(90000);
	step(109000);
	assert.deepEqual(trace, ["sig30"]);
	step(110000);
	assert.deepEqual(trace, ["sig30", "count"]);
	applyCoverChange(position, "pause", 110000);
	step(150000);
	assert.equal(position.answerLeftMs, 10000);
	assert.deepEqual(trace, ["sig30", "count"]);
	applyCoverChange(position, "resume", 150000);
	for (let now = 151000; now <= 160000; now += 1000) step(now);
	assert.deepEqual(trace, ["sig30", ...Array(10).fill("count"), "late"]);
});

it("orders the Last Card confirmation, card turn and verdict cues after a picked answer", () => {
	const match = startBoardGame(lastCardGame, {
		cards: lastCardQuestions,
		way: "pick",
	});
	match.act("play");
	match.act("pick", { choice: "answer" });
	const previous = match.table;
	match.act("confirm");
	assert.deepEqual(buildSceneCues(match.table, match.events, previous), [
		{ name: "confirm", after: undefined },
		{ name: "turn", after: "cardTurn" },
		{ name: "right", after: "verdict" },
	]);
});

it("the actual deferred entry marks the question window through the open and revealed phases", (test) => {
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = { CTales: {} };
	writeBoardViews(() => ({ scene: buildTableScene }));
	const match = lastCardTable({ seats: 2 });
	const [seat] = match.arrange({
		hands: [[["number", "leaf"]], [["number", "cone"]]],
		stock: [["number", "leaf"]],
		follow: null,
	});
	match.press("play", { id: match.table.zones[`hand:${seat}`][0] });
	const readWindow = () =>
		sceneOf(match.table, match.events, {
			actions: match.engine.listLegalActions(match.table),
			rule: lastCardGame,
			variants: shared.owlVariants,
		}).questionWindow;
	assert.equal(readWindow(), "question");
	match.press("show");
	assert.equal(readWindow(), "verdict");
});

it("Ladder points to the forced draw after a seat has played its whole hand", () => {
	const match = game({ id: "ladder", seats: 1, length: 5 });
	const picture = () =>
		tableSceneFor(
			match.table,
			match.engine.listLegalActions(match.table),
			match.events,
		);
	assert.equal(picture().deckArrow, false);
	const count = match.table.zones[`hand:${match.table.turnSeat}`].length;
	for (let i = 0; i < count; i++) {
		match.playCard();
		match.answer("wrong");
		match.choose("next");
	}
	assert.equal(match.actions("draw").length, 1);
	assert.equal(picture().deckArrow, true);
	match.choose("draw");
	assert.equal(picture().deckArrow, false);
});

it("the scene follows the card caption choice", () => {
	const match = lastCardTable();
	const [seat] = match.arrange({
		hands: [[["number", "leaf"]], [["number", "cone"]]],
		stock: [["number", "leaf"]],
	});
	const id = match.table.zones[`hand:${seat}`][0];
	const area = match.table.ledger.questions[match.table.cardQuestions[id]].area;
	assert.ok(area);
	assert.equal(scene(match, true).captions[id], area);
	assert.deepEqual(scene(match, false).captions, {});
});
