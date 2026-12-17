import assert from "node:assert/strict";
import { it } from "node:test";
import { checkHeldSourceFindings } from "../../../../check/source-rules/check-held-source-findings.mjs";

it("keeps a held issue by path and subject and reports distinct issues in a selected site", () => {
	const ref = "src/cloudsoup/reference.mjs";
	const findings = [];
	const context = {
		root: "/held-findings",
		sourceFolder: "src",
		selectedProduct: "cloudsoup",
		hasPath: () => true,
		readFileText: () =>
			JSON.stringify({
				sourceReader: [
					["names", ref, "held", "word retained"],
					["names", ref, "gone", "word retained"],
					[
						"names",
						"src/cloudsunset/editor.mjs",
						"different site",
						"word retained",
					],
					["other", ref, "different rule", "word retained"],
				],
			}),
	};

	checkHeldSourceFindings(
		"names",
		[
			{ path: ref, subject: "held", message: "old finding" },
			{ path: ref, subject: "new", message: "new finding" },
		],
		{ findings, baseline: { context, baselineFile: "tool-baselines.json" } },
	);

	assert.deepEqual(findings, [
		"new finding",
		'held source finding is absent: ["src/cloudsoup/reference.mjs","gone"]; lower the baseline',
	]);
});

const check = ({
	entries,
	selectedProduct,
	repositoryWide = false,
	hasBaseline = true,
}) => {
	const findings = [];
	checkHeldSourceFindings("names", [], {
		findings,
		baseline: {
			baselineFile: "tool-baselines.json",
			context: {
				root: "/held-findings",
				sourceFolder: "src",
				selectedProduct,
				hasPath: () => hasBaseline,
				readFileText: () => {
					assert.ok(hasBaseline);
					return JSON.stringify({ sourceReader: entries });
				},
			},
			options: { repositoryWide },
		},
	});
	return findings;
};

const held = ["names", "src/two/views.mjs", "old view", "reserved word"];

it("checks entries outside the selected product when the rule is repository wide", () => {
	assert.deepEqual(check({ entries: [held], selectedProduct: "one" }), []);
	const stale =
		'held source finding is absent: ["src/two/views.mjs","old view"]; lower the baseline';
	assert.deepEqual(
		check({ entries: [held], selectedProduct: "one", repositoryWide: true }),
		[stale],
	);
	assert.deepEqual(check({ entries: [held] }), [stale]);
});

it("permits a missing baseline file or an absent list", () => {
	assert.deepEqual(check({ hasBaseline: false }), []);
	assert.deepEqual(check({}), []);
});

it("refuses malformed and duplicate baseline rows", () => {
	assert.throws(() => check({ entries: [["names", "src/two/views.mjs"]] }), {
		message: "Invalid source reader baseline row",
	});
	assert.throws(() => check({ entries: [held, held] }), {
		message:
			'Duplicate source reader baseline row: ["src/two/views.mjs","old view"]',
	});
});
