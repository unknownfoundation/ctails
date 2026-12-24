// Use controlled counts so a clean verdict cannot hide absent evidence.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	formatCheckSummary,
	listCommandUsages,
	readCheckCount,
	readOpeningComment,
	readProductFeature,
	readProductScope,
} from "../../../../shared/repository/command-metadata.mjs";

const CHECK = "sample";

it("reads the opening metadata from a JavaScript command after its interpreter line", () => {
	const lines = readOpeningComment(
		"#!/usr/bin/env node\n// Usage: [<site>]\n// Products: feature closedWords\n\nexport {};",
		"command.mjs",
	);

	assert.deepEqual(listCommandUsages(lines), ["[<site>]"]);
	assert.equal(readProductScope(lines), "feature closedWords");
	assert.equal(readProductFeature(readProductScope(lines)), "closedWords");
});

it("reads the opening metadata from Python and keeps held scope distinct from a feature", () => {
	const lines = readOpeningComment(
		'"""Usage: [--output=<folder>]\nProducts: held\n"""\nprint("ready")\n',
		"command.py",
	);

	assert.deepEqual(listCommandUsages(lines), ["[--output=<folder>]"]);
	assert.equal(readProductScope(lines), "held");
	assert.equal(readProductFeature("held"), undefined);
});

describe("formatCheckSummary", () => {
	it("ends on the count line that names each unit read and the findings, in the order of the units", () => {
		const { lines, code } = formatCheckSummary(CHECK, [], {
			reads: [
				[12, "files", "none"],
				[3, "keys"],
			],
		});

		assert.deepEqual(lines, ["sample: 12 files read, 3 keys read, 0 findings"]);
		assert.equal(code, 0);
	});

	it("turns a required unit read 0 times into a finding with its reason and the code 1", () => {
		const { lines, code } = formatCheckSummary(CHECK, [], {
			reads: [[0, "files", "the folder holds none"]],
		});

		assert.deepEqual(lines, [
			"sample: read no files: the folder holds none",
			"sample: 0 files read, 1 finding",
		]);
		assert.equal(code, 1);
	});

	it("keeps a unit read 5 times green beside the same unit read 0 times being red", () => {
		assert.equal(
			formatCheckSummary(CHECK, [], {
				reads: [[5, "files", "the folder holds none"]],
			}).code,
			0,
		);
		assert.equal(
			formatCheckSummary(CHECK, [], {
				reads: [[0, "files", "the folder holds none"]],
			}).code,
			1,
		);
	});

	it("tells a unit with no reason read 0 times and makes no finding of it", () => {
		const { lines, code } = formatCheckSummary(CHECK, [], {
			reads: [
				[4, "files", "none"],
				[0, "supplements"],
			],
		});

		assert.deepEqual(lines, [
			"sample: 4 files read, 0 supplements read, 0 findings",
		]);
		assert.equal(code, 0);
	});

	it("says the verb of a unit that is not read", () => {
		const { lines } = formatCheckSummary(CHECK, [], {
			reads: [[2, "sites", undefined, "held"]],
		});

		assert.deepEqual(lines, ["sample: 2 sites held, 0 findings"]);
	});

	it('writes "1 finding" for one and "2 findings" for two', () => {
		assert.equal(
			formatCheckSummary(CHECK, ["a"], { reads: [[1, "files"]] }).lines.at(-1),
			"sample: 1 files read, 1 finding",
		);
		assert.equal(
			formatCheckSummary(CHECK, ["a", "b"], { reads: [[1, "files"]] }).lines.at(
				-1,
			),
			"sample: 1 files read, 2 findings",
		);
	});

	it("appends the scope the run was narrowed to", () => {
		assert.equal(
			formatCheckSummary(CHECK, [], {
				reads: [[1, "files"]],
				reportOptions: {
					scope: "cloudsoup",
				},
			}).lines.at(-1),
			"sample: 1 files read, 0 findings in cloudsoup",
		);
	});

	it("prints the findings sorted, each with the name of the check, before the count line", () => {
		const { lines, code } = formatCheckSummary(
			CHECK,
			["b: second", "a: first"],
			{ reads: [[1, "files"]] },
		);

		assert.deepEqual(lines, [
			"sample: a: first",
			"sample: b: second",
			"sample: 1 files read, 2 findings",
		]);
		assert.equal(code, 1);
	});

	it("leaves the findings it was given as they were", () => {
		const givenLines = ["b", "a"];

		formatCheckSummary(CHECK, givenLines, { reads: [[0, "files", "reason"]] });
		assert.deepEqual(givenLines, ["b", "a"]);
	});
});

it("all accepts a count with a separate source-files trailer", () => {
	const report = formatCheckSummary("b", [], {
		reads: [
			[0, "pages"],
			[0, "styles, scripts and token files"],
			[1, "source files"],
		],
		reportOptions: { sourceFiles: 1 },
	});

	const result = readCheckCount("b", `${report.lines.join("\n")}\n`);
	assert.equal(report.code, 0);
	assert.deepEqual(result, {
		count:
			"b: 0 pages read, 0 styles, scripts and token files read, 1 source files read, 0 findings, 1 source files",
		clean: true,
	});
});

it("reads the terminal count for the named check and requires evidence of work", () => {
	assert.deepEqual(readCheckCount("b", "b: 1 file read, 0 findings\nnext\n"), {
		count: null,
		clean: false,
	});
	assert.deepEqual(readCheckCount("b", "a: 1 file read, 0 findings\n"), {
		count: null,
		clean: false,
	});
	assert.deepEqual(
		readCheckCount("b", "b: 0 files read, 0 findings, 1 source files\n"),
		{
			count: "b: 0 files read, 0 findings, 1 source files",
			clean: false,
		},
	);
});

it("reports ten findings as a failed check", () => {
	const count = "b: 1 file read, 10 findings";
	assert.deepEqual(readCheckCount("b", `${count}\n`), { count, clean: false });
});
