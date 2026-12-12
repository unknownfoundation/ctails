// Plant one missing route, field or broken phrase at a time in the family catalogue.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";
import search from "../../../src/shared/locales/search.json" with {
	type: "json",
};

const catalogue = "src/shared/locales/search.json";

describe("Search the web rules", () => {
	after(removeTrees);

	for (const [title, change, finding] of [
		["accepts the declared routes", () => {}, null],
		[
			"requires a separate route for a timeout",
			(copy) => delete copy.webSearch.answer._rules.pick.single.late,
			"answer._rules.pick.single.late",
		],
		[
			"refuses an unknown section kind",
			(copy) => {
				copy.webSearch.section._rules["unlisted-form"] = "works";
			},
			"section._rules.unlisted-form",
		],
		[
			"refuses a route that points to an absent phrase",
			(copy) => {
				copy.webSearch.entry._rules.rename.renamed.renamed = "missing";
			},
			"entry.phrases.missing",
		],
		[
			"refuses a slot that would draw an unseen field",
			(copy) => {
				copy.webSearch.answer.template += " {hidden}";
			},
			"answer.template",
		],
		[
			"requires the right answer slot",
			(copy) => {
				copy.webSearch.answer.template = copy.webSearch.answer.template.replace(
					"{answer}",
					"",
				);
			},
			"answer.template",
		],
		[
			"refuses an address that cannot fit",
			(copy) => {
				copy.webSearch.entry.phrases.renamed = "é".repeat(1400);
			},
			"length cap",
		],
	]) {
		it(title, () => {
			const copy = structuredClone(search);
			change(copy);
			const result = runCheck(
				"web-search-rules",
				makeTree({ [catalogue]: copy }),
			);
			assert.equal(
				result.code,
				finding ? 1 : 0,
				result.stderr || result.lines.join("\n"),
			);
			assert.match(
				result.last,
				/^web-search-rules: \d+ rules read, \d+ findings?/,
			);
			if (finding)
				assert.ok(
					result.lines.some((line) => line.includes(finding)),
					result.lines.join("\n"),
				);
		});
	}
});
