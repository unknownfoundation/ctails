// The message reports the judged question even while the next control is available.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	findOwlPromptKey,
	calculateOwlPeekDelay,
	findOwlPromptKey as tableOwlKey,
} from "../../../../../../src/cloudforest/features/table/engine/owl.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";

it("names a missed answer before a lawful Continue action", () => {
	assert.equal(
		findOwlPromptKey(
			{ question: { judged: true }, results: [{ outcome: "missed" }] },
			[{ type: "next" }],
		),
		"verdict.wrong",
	);
});

it("draws the configured midpoint from the supplied random stream", () => {
	assert.equal(
		calculateOwlPeekDelay(() => 0.5, 600, 1000),
		800,
	);
});

startPageInputs();

describe("Shared live table", () => {
	it("F06 gives an unopened Flash board its own owl message", () => {
		const actions = [{ type: "choose", id: "first", seat: "seat-0" }];
		assert.equal(
			tableOwlKey({ game: "flash", question: null }, actions),
			"flashChoose",
		);
		assert.equal(
			tableOwlKey({ game: "ladder", question: null }, actions),
			"choose",
		);
	});

	it("F06 distinguishes the available source, remove and continue actions", () => {
		for (const [game, move, message] of [
			["collect", "play", "source"],
			["last-card", "remove", "remove"],
			["last-card", "shed", "remove"],
			["last-card", "nameSuit", "suit"],
			["ladder", "draw", "draw"],
			["ladder", "next", "continue"],
		])
			assert.equal(
				tableOwlKey({ game, question: null }, [{ type: move }]),
				message,
			);
	});

	it("F06 names a Flash question, a revealed answer and each accepted verdict", () => {
		const question = { mode: "aloud", revealed: false, judged: false };
		assert.equal(
			tableOwlKey({ game: "flash", question }, []),
			"question.aloud",
		);
		assert.equal(
			tableOwlKey(
				{ game: "flash", question: { ...question, revealed: true } },
				[],
			),
			"shown",
		);
		for (const [outcome, message] of [
			["right", "right"],
			["wrong", "wrong"],
			["late", "late"],
			["missed", "wrong"],
		]) {
			assert.equal(
				tableOwlKey(
					{
						game: "flash",
						question: { ...question, revealed: true, judged: true },
						results: [{ outcome }],
					},
					[],
				),
				"verdict." + message,
			);
		}
	});
});
