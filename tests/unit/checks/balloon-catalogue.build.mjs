// Use equal question totals to isolate ordered identity when checking a built catalogue.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { gzipSync } from "node:zlib";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const APP = "src/cloudballoon";
const PAGE = "dist/cloudballoon/index.html";

function catalogueTree(
	ids,
	{
		empty = false,
		page = true,
		questions = [{ id: "first" }, { id: "second" }],
	} = {},
) {
	const areas = empty ? [] : ["storage"];
	const encoded = gzipSync(
		JSON.stringify(empty ? {} : { storage: ids }),
	).toString("base64");
	const files = {
		["data/cloudballoon/catalogue.json"]: {
			areas,
			quizzes: areas.map((id) => ({ id })),
			smallestOfferedQuiz: 2,
		},
		["data/cloudballoon/areas/storage.json"]: { questions },
		[APP + "/config/quiz-rules.json"]: { shouldOfferTwoAnswerQuestions: true },
	};
	if (page)
		files[PAGE] =
			'<script id="catalogue">' +
			JSON.stringify({ areaIds: encoded, rows: ids.length >= 2 ? areas : [] }) +
			"</script>";
	return makeTree(files);
}

describe("Balloon catalogue command", () => {
	after(removeTrees);

	for (const [entry, command, args, scope] of [
		["scoped leaf", "balloon-catalogue", ["cloudballoon"], " in cloudballoon"],
		[
			"scoped dispatcher",
			"all",
			["--check=balloon-catalogue", "cloudballoon"],
			" in cloudballoon",
		],
		["default dispatcher", "all", ["--check=balloon-catalogue"], ""],
	]) {
		for (const [claim, ids, options, diagnostic, count, areas, questions] of [
			[
				"compares ordered question IDs even when counts match",
				["second", "first"],
				{},
				`${PAGE}: inline catalogue: storage: question 1 is "second", expected "first"`,
				1,
				0,
				0,
			],
			[
				"accepts question IDs in source order",
				["first", "second"],
				{},
				null,
				0,
				1,
				2,
			],
			[
				"H-R04 refuses an empty catalogue",
				[],
				{ empty: true },
				"read no areas: the inline catalogue names no area",
				1,
				0,
				0,
			],
			[
				"H-R04 refuses a catalogue with no questions",
				[],
				{ questions: [] },
				"read no question IDs: the inline catalogue names no question",
				1,
				1,
				0,
			],
			[
				"H-R04 names a missing built page",
				["first", "second"],
				{ page: false },
				`${PAGE}: inline catalogue: ENOENT`,
				1,
				0,
				0,
			],
		]) {
			it(`N135 ${claim} through the ${entry}`, () => {
				const result = runCheck(command, catalogueTree(ids, options), args);
				const faults = result.lines.filter(
					(line) =>
						line.startsWith("balloon-catalogue:") &&
						!line.includes("areas read,"),
				);
				assert.deepEqual(
					faults.map((line) => line.split(": no such file or directory")[0]),
					diagnostic ? ["balloon-catalogue: " + diagnostic] : [],
				);
				const summary = `balloon-catalogue: ${areas} areas read, ${questions} question IDs read, ${count ? "1 finding" : "0 findings"}${scope}`;
				assert.ok(result.lines.includes(summary), result.lines.join("\n"));
				assert.equal(result.code, count, result.lines.join("\n"));
			});
		}
	}

	it("N135 refuses an unknown product before reporting a clean catalogue", () => {
		const result = runCheck(
			"balloon-catalogue",
			catalogueTree(["first", "second"]),
			["absent"],
		);
		assert.equal(result.code, 1, result.last);
		assert.equal(
			result.lines[0],
			'balloon-catalogue: unknown product "absent"; choose cloudballoon',
		);
		assert.equal(
			result.last,
			"balloon-catalogue: 0 areas read, 0 question IDs read, 1 finding in absent",
		);
	});

	it("N135 refuses an unknown product at the dispatcher", () => {
		const result = runCheck("all", catalogueTree(["first", "second"]), [
			"--check=balloon-catalogue",
			"absent",
		]);
		assert.equal(result.code, 2);
		assert.equal(
			result.stderr.trim(),
			"all: choose one site from cloudballoon (received absent)",
		);
	});
});
