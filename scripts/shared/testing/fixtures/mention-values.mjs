import assert from "node:assert/strict";
import { buildCheckValues } from "./check-values.mjs";

export const TOOL = ["assis", "tant"].join("");

export const OTHER_PROJECT = ["service", "decoder"].join("-");

export const buildTree = (changes = {}) => ({
	"src/soup/README.md": "A reference.\n",
	"src/soup/x.mjs": "// A helper.\nconst a = 1;\n",
	...changes,
});

export const buildMentionInspector =
	(runMentions) =>
	(files, { args = [] } = {}) => {
		const context = buildCheckValues(files, args[0]);
		let report;
		assert.doesNotThrow(() => {
			report = runMentions(context);
		});
		return { ...report, last: report.lines.at(-1) };
	};
