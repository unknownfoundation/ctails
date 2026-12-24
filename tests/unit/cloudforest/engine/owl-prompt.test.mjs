import { startLiveTable } from "../../../fixtures/cloudforest/live-table-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	resolveOwlPrompt,
	selectNextOwlLine,
	resolveOwlPrompt as constellateOwl,
} from "../../../../src/cloudforest/engine/owl-prompt.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";

const MISSING_OWL_VARIANTS_CHOOSE_PATTERN = /Missing owl variants for choose/;
const ADA_LOUD_SAY_PATTERN = /Ada.*(loud|say)/;

it("draws a different line when woken again even if the next random value repeats", () => {
	const lines = ["Stop it", "What do you want?", "I was asleep"];
	const first = selectNextOwlLine(lines, -1, () => 0);
	const second = selectNextOwlLine(lines, first, () => 0);
	assert.equal(lines[first], "Stop it");
	assert.equal(lines[second], "What do you want?");
	assert.equal(
		selectNextOwlLine(lines, second, () => 0.99999),
		2,
	);
});

it("shows the only line of a mood again when it was the line shown last", () => {
	assert.equal(
		selectNextOwlLine(["Only line"], 0, () => 0.5),
		0,
	);
});

it("keeps the active owl line while a prompt's key stays the same", () => {
	const previous = {
		key: "choose",
		index: 0,
		last: { choose: 0 },
		fields: { seat: "Ari" },
	};
	const next = resolveOwlPrompt(previous, {
		key: "choose",
		fields: { seat: "Rae" },
		variants: { choose: ["One line"] },
		random: () => assert.fail("redrew a line within the same prompt"),
	});
	assert.equal(next, previous);
});

it("reuses a prompt with one line after leaving it and records the new fields", () => {
	const previous = { key: "pick", index: 1, last: { pick: 1, choose: 0 } };
	const next = resolveOwlPrompt(previous, {
		key: "choose",
		fields: { seat: "Rae" },
		random: () => 0.2,
		variants: { choose: ["One line"] },
	});
	assert.deepEqual(next, {
		key: "choose",
		index: 0,
		last: { pick: 1, choose: 0 },
		fields: { seat: "Rae" },
	});
});

it("names an owl prompt that has no authored line", () => {
	assert.throws(
		() =>
			resolveOwlPrompt(null, {
				key: "choose",
				variants: { choose: [] },
				random: () => 0,
			}),
		new RegExp(MISSING_OWL_VARIANTS_CHOOSE_PATTERN),
	);
});

{
	startPageInputs();

	const start = startLiveTable;

	describe("Shared live table", () => {
		it("repeats the only owl line and avoids the last line when two are available", () => {
			const key = "flashChoose";
			const previous = { key: "shown", last: { [key]: 0 } };
			const entry = { key, fields: { seat: "seat-0" }, random: () => 0 };
			assert.equal(
				constellateOwl(previous, {
					...entry,
					variants: { [key]: ["Only line"] },
				}).index,
				0,
			);
			assert.equal(
				constellateOwl(previous, {
					...entry,
					variants: { [key]: ["First line", "Second line"] },
				}).index,
				1,
			);
		});

		it("a prompt persists within a phase and rotates on return to that phase", () => {
			const variants = {
				"question.say": [
					"{name}, say it.",
					"{name}, out loud.",
					"{name}, say your answer.",
				],
			};
			const first = constellateOwl(null, {
				key: "question.say",
				fields: { name: "Ada" },
				variants,
				random: () => 0,
			});
			const repeated = constellateOwl(first, {
				key: "question.say",
				fields: { name: "Ada" },
				variants,
				random: () => 0,
			});
			const returned = constellateOwl(
				{ ...first, key: "cover.pause" },
				{
					key: "question.say",
					fields: { name: "Ada" },
					variants,
					random: () => 0,
				},
			);
			assert.equal(repeated, first);
			assert.notEqual(returned.index, first.index);
			assert.match(
				variants[returned.key][returned.index].replace(
					"{name}",
					returned.fields.name,
				),
				ADA_LOUD_SAY_PATTERN,
			);
		});

		it("owl variants use their own stream and describe the same legal action", () => {
			const { table, engine } = start();
			const rearranged = structuredClone(table);
			for (let i = 0; i < 5; i++) tableSceneFor(rearranged);
			const play = engine
				.listLegalActions(table)
				.find((action) => action.type === "choose");
			const advance = (t) =>
				engine.applyTableAction(t, {
					...play,
					revision: t.revision,
					tableId: t.tableId,
					now: t.runningSince,
				}).table;
			const first = advance(table),
				second = advance(rearranged);
			assert.deepEqual(first.question, second.question);
			assert.equal(first.draws, second.draws);
			assert.deepEqual(tableSceneFor(first).owl, tableSceneFor(second).owl);
		});
	});
}
