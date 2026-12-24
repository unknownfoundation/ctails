// Last card instructions couple the browser's owl prompt with the table display.
import { JOKER_KIND_ID } from "../../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";
import { resolveQuestionCardEffect } from "../../../../src/cloudforest/features/table/engine/games/last-card-effect.mjs";
import { buildLastCardBoardPresentation as renderLastCardBoard } from "../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import {
	hand,
	lastCardTable,
} from "../../../fixtures/cloudforest/sheet-table.mjs";

const cone = ["number", "cone"];
const leaf = ["number", "leaf"];
const joker = ["joker"];

function owlOf(t) {
	const table = {},
		questionWindow = {},
		tableScene = tableSceneFor(t);
	runForestModules({
		paths: ["features/table/managers/owl-prompt.mjs"],
		source: '\npaintTableOwl(position,[],"focus");',
		sandbox: {
			tableScene,
			position: t,
			table,
			questionWindow,
			resolveQuestionCardEffect,
			JOKER_KIND_ID,
			GAME_LAST_CARD: "last-card",
			reviewing: false,
			gameData: {
				shared: {
					owlVariants: {
						[tableScene.owl.key]: Array(tableScene.owl.index + 1).fill(
							"{detail}",
						),
					},
				},
			},
			buildBoardNames: () => ({}),
			findActor: () => null,
			playingCards: new Map(),
			GAME: {},
			formatSuitWord: (suit) => suit,
			formatWord: (key, { count } = {}) =>
				count === undefined ? key : `${key} ${count}`,
			findElement: (_, element) => element,
		},
	});
	assert.equal(questionWindow.textContent, undefined);
	return table.textContent;
}

describe("Last card instructions", () => {
	for (const [kind, place, phase] of [
		["queen", ["queen", "cone"], "remove"],
		["joker", joker, "suit"],
	]) {
		for (const remaining of [0, 1]) {
			it(
				"a right " +
					kind +
					" with " +
					remaining +
					" cards left offers only a playable effect",
				() => {
					const game = lastCardTable();
					const [seat, starter] = game.arrange({
						hands: [[place, ...Array(remaining).fill(leaf)], [cone]],
					});
					game.table.starter = starter;
					game.press("play", { id: hand(game.table, seat)[0] });
					game.judge("right");
					const t = game.table;
					const before = structuredClone(t);
					const { question: effect } = renderLastCardBoard({
						tablePosition: t,
						activeQuestion: t.question,
						result: t.results.at(-1),
						name: String,
						words: (key) => key,
						question: ({ effect: questionEffect }) => questionEffect,
					});
					assert.equal(
						owlOf(t).includes(`card.effect.${kind}`),
						Boolean(remaining),
					);
					assert.equal(
						effect.includes(`card.effect.${kind}`),
						Boolean(remaining),
					);
					assert.deepEqual(t, before);
					game.press("next");
					assert.equal(game.table.endReason, remaining ? null : "empty-hand");
					assert.equal(game.table.phase === phase, Boolean(remaining));
				},
			);
		}
	}
});
