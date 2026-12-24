// Last card instructions couple the browser's owl prompt with the table display.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLastCardBoardPresentation as renderLastCardBoard } from "../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { probeOwlSpeech } from "../../../fixtures/cloudforest/owl-speech-probe.mjs";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	hand,
	lastCardTable,
} from "../../../fixtures/cloudforest/sheet-table.mjs";

const cone = ["number", "cone"];

const leaf = ["number", "leaf"];

const joker = ["joker"];

const owlOf = async (test, t) => {
	const scene = tableSceneFor(t);
	const fixture = await probeOwlSpeech(test, {
		scene,
		variants: { [scene.owl.key]: Array(scene.owl.index + 1).fill("{detail}") },
		words: Object.fromEntries(
			[
				"owl.detail.suit",
				"suit.cone",
				"suit.leaf",
				"suit.flame",
				"suit.what",
				"card.effect.queen",
				"card.effect.joker",
				"owl.detail.noPenalty",
				"owl.detail.missDraw",
				"owl.detail.drawnForFit",
				"owl.detail.joker",
			].map((key) => [key, { one: key }]),
		),
	});
	const question = fixture.page.createElement("dialog");
	question.textContent = "Question stays here";
	fixture.table.append(question);
	fixture.applyTableOwl(t, [], "focus");
	assert.equal(question.textContent, "Question stays here");
	return fixture.prompt.textContent;
};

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
				async (test) => {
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
						(await owlOf(test, t)).includes(`card.effect.${kind}`),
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
