// chooses the largest compatible group even when the first card touches two facts.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";
import { selectIndependentQuestions } from "../../../../../../../src/cloudforest/features/table/engine/questions/evidence-supply.mjs";

it("chooses the largest compatible group even when the first card touches two facts", () => {
	const cards = [
		{ id: "combined", rests_on: ["a", "b"] },
		{ id: "one", rests_on: ["a"] },
		{ id: "two", rests_on: ["b"] },
	];
	assert.equal(
		selectIndependentQuestions({ questions: cards, answered: new Set() })
			.length,
		2,
	);
	assert.deepEqual(
		selectIndependentQuestions({
			questions: cards,
			random: null,
			answered: new Set(),
		}),
		[cards[1], cards[2]],
	);
});

it("draws conflicting card identifiers in fixed English order", () => {
	const cards = [
		{ id: "amazon_ebs/a", rests_on: ["a"] },
		{ id: "amazon-ec2/a", rests_on: ["a"] },
	];
	assert.deepEqual(
		selectIndependentQuestions({
			questions: cards,
			random: () => 0,
			answered: new Set(),
		}),
		[cards[0]],
	);
});

it("keeps English question order across default locales", () => {
	const subject = import.meta.resolve(
		"../../../../../../../src/cloudforest/features/table/engine/questions/evidence-supply.mjs",
	);
	const source = `
		import { selectIndependentQuestions } from ${JSON.stringify(subject)};
		const identifiers = ["a", "ä", "ch", "h", "i", "y", "ą", "a-b", "a_b", "z"];
		const questions = identifiers.map(id => ({ id, rests_on: [id] }));
		const ordered = selectIndependentQuestions({ questions, answered: new Set() });
		console.log(JSON.stringify({ locale: new Intl.Collator().resolvedOptions().locale, ids: ordered.map(({ id }) => id) }));
	`;
	for (const locale of ["en-US", "lt", "cs", "th"]) {
		const run = spawnSync(
			process.execPath,
			["--input-type=module", "--eval", source],
			{
				env: { ...process.env, LANG: locale, LC_ALL: locale },
				encoding: "utf8",
			},
		);
		assert.equal(run.status, 0, run.stderr);
		const observed = JSON.parse(run.stdout);
		assert.equal(observed.locale, locale);
		assert.deepEqual(
			observed.ids,
			["a", "ä", "ą", "a_b", "a-b", "ch", "h", "i", "y", "z"],
			locale,
		);
	}
});
