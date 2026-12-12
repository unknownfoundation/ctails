// Verdict evidence retains the supplied facts, markings and answer explanations.
import { it } from "node:test";
import assert from "node:assert/strict";
import { question } from "./fixtures.mjs";
import { evidence } from "../../../src/cloudballoon/managers/session/evidence.mjs";

it("32. Every choice shows its evidence and only picked wrong choices show their difference", () => {
	const record = question("q");
	record.choices[0].text = "A long sentence. ".repeat(20);
	record.choices[0].facts = [
		{ attribute: "limit", label: "Limit", text: "20 GiB" },
	];
	record.choices.slice(1).forEach((choice, index) => {
		choice.is_right = true;
		choice.statement = { pointer: choice.id, text: index ? null : "statement" };
		record.thread.push({
			pointer: choice.id,
			card: { area: "A", service: choice.id },
			pages: ["shared", choice.id],
			checked_on: null,
		});
	});
	const before = evidence(record);
	assert.deepEqual(before.choices[0], {
		id: "a",
		text: record.choices[0].text,
		facts: record.choices[0].facts,
	});
	const after = evidence(record, ["a", "b"]);
	assert.deepEqual(
		after.choices.map((choice) => choice.mark),
		["picked-wrong", "picked-right", "omitted-right"],
	);
	assert.deepEqual(after.choices[0].facts, record.choices[0].facts);
	assert.deepEqual(after.choices[2].statement, { pointer: "c", text: null });
	record.choices[0].difference = { pointer: "b", text: "Difference" };
	assert.deepEqual(
		evidence(record, ["a"]).choices[0].difference,
		record.choices[0].difference,
	);
	assert.deepEqual(evidence(record, []).choices[0].difference, null);
});
