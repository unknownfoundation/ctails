// The message reports the judged question even while the next control is available.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	calculateOwlPeekDelay,
	findOwlPromptKey,
	findOwlPromptKey as tableOwlKey,
} from "../../../../../../src/cloudforest/features/table/engine/owl.mjs";

it("names a missed answer before a lawful Continue action", () => {
	assert.equal(
		findOwlPromptKey(
			{ question: { judged: true }, results: [{ outcome: "wrong" }] },
			[{ type: "next" }],
		),
		"verdict.wrong",
	);
});

readPageInputs();

describe("Shared live table", () => {
	it("gives an unopened Flash board its own owl message", () => {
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

	it("distinguishes the available source, remove and continue actions", () => {
		for (const [game, move, message] of [
			["collect", "play", "source"],
			["last-card", "remove", "remove"],
			["last-card", "nameSuit", "suit"],
			["ladder", "draw", "draw"],
			["ladder", "next", "continue"],
		])
			assert.equal(
				tableOwlKey({ game, question: null }, [{ type: move }]),
				message,
			);
	});

	it("names a Flash question, a revealed answer and each accepted verdict", () => {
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
				`verdict.${message}`,
			);
		}
	});
});

describe("The accepted owl presentation", () => {
	it("schedules the next peek within the full 20 to 40 second interval", () => {
		assert.equal(typeof calculateOwlPeekDelay, "function");
		assert.equal(
			calculateOwlPeekDelay(() => 0.5, 600, 1000),
			800,
		);
		assert.equal(
			calculateOwlPeekDelay(() => 0, 20000, 40000),
			20000,
		);
		assert.ok(calculateOwlPeekDelay(() => 0.99999, 20000, 40000) >= 39999);
	});
});
