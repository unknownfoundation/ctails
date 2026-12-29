import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { ruleBook } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { PILE_LAYER_COUNT } from "../../../../src/cloudforest/config/table-motion.mjs";
import { buildTableScene } from "../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { applyStoredTableScene } from "../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import owlWords from "../../../../src/cloudforest/locales/owl.mjs";
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";
import { probeOwlSpeech } from "../../../fixtures/cloudforest/owl-speech-probe.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";

it("the missed-king review state says to draw two", () => {
	const registry = readPageRegistry(
		resolveSourceUrl("src/cloudforest/page-registry.mjs"),
	);
	const missedKing = registry.states.find(
		({ state }) => state === "?screen=table&game=last-card&state=king-missed",
	);
	assert.equal(
		missedKing.shows,
		"A missed king keeps the follow suit and draws two cards",
	);
});

for (const outcome of ["wrong", "late"]) {
	for (const seed of [17, 18]) {
		it(`the owl shows two cards owed for a ${outcome} king at seed ${seed}`, async (test) => {
			const match = lastCardTable({ seed });
			match.arrange({
				hands: [
					[
						["king", "cone"],
						["number", "cone"],
					],
					[["number", "cone"]],
				],
			});
			match.press("play");
			match.judge(outcome);
			const table = match.table;
			const boardLines = Object.fromEntries(
				Object.entries(owlWords.table).map(([key, variants]) => [
					`table.${key}`,
					variants,
				]),
			);
			const scene = buildTableScene(table, match.events, {
				pileLayerCount: PILE_LAYER_COUNT,
				actions: match.engine.listLegalActions(table),
				rule: lastCardGame,
				variants: ruleBook.shared.owlVariants,
				boardLines,
			});
			const fixture = await probeOwlSpeech(test, {
				scene,
				boardLines,
				variants: ruleBook.shared.owlVariants,
				words: {
					"owl.detail.suit": { one: "Follow {suit}." },
					"suit.cone": { one: "Cone" },
					"owl.detail.missDraw": { one: "You take {count} from the top." },
				},
			});
			test.after(() => Reflect.deleteProperty(globalThis, "CSS"));
			globalThis.CSS = { escape: String };
			fixture.applyTableOwl(table, [], "focus");
			assert.ok(
				fixture.line.textContent.includes("Draw 2"),
				fixture.line.textContent,
			);
			match.press("next");
			assert.deepEqual(match.table.owed[match.table.turnSeat], [
				{ reason: "missedKing", count: 2 },
			]);
		});
	}
}

for (const outcome of ["wrong", "late"]) {
	it(`the owl tells a seat drawing for its own ${outcome} king that its turn passes`, async (test) => {
		const match = lastCardTable({ seed: 2, seats: 3 });
		const king = match
			.actions("play")
			.find(({ id }) => match.table.cardPlaces[id].kind === "king");
		assert.ok(king);
		assert.equal(match.table.turnSeat, "seat-2");
		match.press("play", { id: king.id });
		match.judge(outcome);
		match.press("next");
		const boardLines = Object.fromEntries(
			Object.entries(owlWords.table).map(([key, variants]) => [
				`table.${key}`,
				variants,
			]),
		);
		const scene = () =>
			buildTableScene(match.table, match.events, {
				pileLayerCount: PILE_LAYER_COUNT,
				actions: match.engine.listLegalActions(match.table),
				rule: lastCardGame,
				variants: ruleBook.shared.owlVariants,
				boardLines,
			});
		const fixture = await probeOwlSpeech(test, {
			scene: scene(),
			boardLines,
			variants: ruleBook.shared.owlVariants,
			words: {
				"owl.detail.suit": { one: "Follow {suit}." },
				"owl.detail.drawnForFit": {
					one: "You drew {count} card to find a play.",
				},
				"suit.mushroom": { one: "Mushroom" },
			},
		});
		test.after(() => Reflect.deleteProperty(globalThis, "CSS"));
		globalThis.CSS = { escape: String };
		fixture.applyTableOwl(match.table, [], "focus");
		assert.equal(
			fixture.line.textContent.trim(),
			"Draw 2 for the missed king, then your turn passes.",
		);
		assert.ok(
			fixture.prompt.textContent.endsWith(
				"Draw 2 for the missed king, then your turn passes.",
			),
		);
		assert.deepEqual(match.table.owed["seat-2"], [
			{ reason: "missedKing", count: 2 },
		]);
		assert.equal(match.engine.isCheckpointValid(match.table), true);
		match.press("draw");
		assert.equal(match.table.turnSeat, "seat-2");
		applyStoredTableScene(scene());
		fixture.applyTableOwl(match.table, [], "focus");
		assert.equal(
			fixture.line.textContent.trim(),
			"Draw 1 for the missed king, then your turn passes.",
		);
		match.press("draw");
		assert.deepEqual(match.table.owed["seat-2"], []);
		assert.equal(match.table.turnSeat, "seat-0");
		assert.equal(match.table.phase, "choose");
	});
}
