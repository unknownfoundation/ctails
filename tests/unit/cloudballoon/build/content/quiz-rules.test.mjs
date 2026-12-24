// The page build refuses an unoffered initial time and fractional minute options.

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { copySourceTree } from "../../../../../scripts/shared/testing/roots.mjs";
import rules from "../../../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import { renderSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const root = buildCheckFixtureTree();

after(stopFixtureTrees);

copySourceTree(
	root,
	["src/cloudballoon", "src/shared"],
	(path) => !path.includes("/assets"),
);

let attempt = 0;

const readRules = async (time) => {
	writeFileSync(
		join(root, "src/cloudballoon/features/quiz/config/quiz-rules.mjs"),
		renderSourceRecord({ ...rules, time }),
	);
	const { quizRules } = await import(
		pathToFileURL(join(root, "src/cloudballoon/build/content/quiz-rules.mjs"))
			.href +
			"?attempt=" +
			attempt++
	);
	return quizRules.time;
};

const OPTIONS = [60, 120, 180];

const TIME_CHOSEN_MUST_BE_PATTERN = /time\.chosen must be one of time\.options/;

const TIME_OPTIONS_MUST_BE_PATTERN = /time\.options must be whole minutes/;

describe("The quiz rules' start time", () => {
	it("is accepted when it is one of the time options", async () => {
		for (const chosen of OPTIONS) {
			const time = { options: OPTIONS, chosen };
			assert.deepEqual(await readRules(time), time);
		}
	});
	it("is refused when it is not one of the time options", async () => {
		for (const chosen of [0, 30, 45, 90, "60"])
			await assert.rejects(
				() => readRules({ options: OPTIONS, chosen }),
				TIME_CHOSEN_MUST_BE_PATTERN,
				String(chosen),
			);
	});
	it("is read with options of whole minutes only, so the setup words each one in minutes", async () => {
		const time = { options: OPTIONS, chosen: 60 };
		assert.deepEqual(await readRules(time), time);
		for (const options of [
			[30, 60, 120],
			[60, 90],
			[0, 60],
		])
			await assert.rejects(
				() => readRules({ options, chosen: 60 }),
				TIME_OPTIONS_MUST_BE_PATTERN,
				options.join(),
			);
	});
});
