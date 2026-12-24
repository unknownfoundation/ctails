// A scene follows the physical card and the next legal press through a whole turn.
import {
	listSourceNames,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { existsSync } from "node:fs";
import { buildScene as sceneOf } from "../../../src/cloudforest/features/table/managers/table-scene.mjs";
import { tableSceneFor } from "./scene-fixture.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { game, lastCardTable, shared } from "./sheet-table.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { storeFixture } from "./fixtures.mjs";

const scene = (match) =>
	sceneOf(match.table, match.events, {
		actions: match.engine.legalActions(match.table),
		rule: lastCardGame,
		variants: shared.owlVariants,
		captionsShown: true,
	});
describe("The table scene", () => {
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
		const id = match.table.zones["hand:" + a][0];
		const seven = Object.values(match.table.cardPlaces).find(
			(card) => card.rank === "7" && card.suit === "leaf",
		);
		if (seven.id !== id) {
			const pile = match.table.zones.pile;
			pile[pile.indexOf(seven.id)] = id;
			match.table.zones["hand:" + a][0] = seven.id;
			match.table.cardQuestions[seven.id] = match.table.cardQuestions[id];
			delete match.table.cardQuestions[id];
		}
		assert.equal(scene(match).followMark, null);
		match.press("play", { id: seven.id });
		assert.deepEqual(scene(match).moves, [
			{ kind: "play", card: seven.id, from: "hand:" + a, to: "pile" },
		]);
		match.judge("wrong");
		match.press("next");
		assert.equal(scene(match).followMark, null);
		assert.equal(scene(match).deckArrow, true);
		assert.equal(scene(match).owl.key, "take.penalty");
		const card = match.table.zones.deck[0];
		match.press("draw");
		assert.deepEqual(scene(match).moves, [
			{ kind: "take", card, from: "deck", to: "hand:" + a },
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
		match.press("play", { id: match.table.zones["hand:" + a][0] });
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
		const keeper = savedGame({
			store: storeFixture(),
			exclusive: (fn) => fn(),
		});
		await keeper.commit(null, { table: match.table, events: match.events });
		const { table } = await keeper.restore(match.engine.validate);
		assert.deepEqual(table.covers, ["pause"]);
		assert.deepEqual(table.zones.deck, match.table.zones.deck);
		match.restore(table);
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
		match.press("play");
		match.judge("right");
		match.press("next");
		assert.equal(match.table.turnSeat, second);
		assert.deepEqual(match.table.finishingRound.reached, [first]);
		assert.equal(scene(match).followMark, "cone");
	});

	it("Ladder points to the forced draw after a seat has played its whole hand", () => {
		const match = game("ladder", 1, 5);
		const picture = () =>
			tableSceneFor(
				match.table,
				match.engine.legalActions(match.table),
				match.events,
			);
		assert.equal(picture().deckArrow, false);
		const count = match.table.zones["hand:" + match.table.turnSeat].length;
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
	it("a checkpoint with a persisted owl is refused by the engine", () => {
		const { engine, table } = lastCardTable();
		assert.ok(engine.validate(table));
		assert.equal(engine.validate({ ...table, owl: {} }), false);
	});
	it("engine checkpoints contain the format and data fingerprint, and leave the owl to the page", () => {
		const { table } = lastCardTable();
		assert.equal(table.v, 18);
		assert.equal(table.fingerprint, "slice");
		assert.equal(Object.hasOwn(table, "owl"), false);
	});
	it("Ladder offers play for every fitting card", () => {
		const match = game("ladder", 2, 5);
		assert.deepEqual(
			match.actions("play").map((action) => action.id),
			match.table.zones["hand:" + match.table.turnSeat],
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
		assert.ok(opening.lit.includes("plate:" + match.table.turnSeat));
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
	it("the application modules load after the retired projection is removed", async () => {
		const library = new URL("../../../src/cloudforest/lib/", import.meta.url);
		for (const entry of listSourceNames(library).filter((file) =>
			file.endsWith(".mjs"),
		))
			await import(resolveSourceUrl(new URL(entry, library)));
		assert.equal(
			existsSync(
				resolveSourceUrl("src/cloudforest/lib/legacy-table-fields.mjs"),
			),
			false,
		);
	});
});
