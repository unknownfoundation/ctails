// The frame runner keeps equal filenames with their own state, indexes every planted difference, settles each arrival, retakes a slow state and refuses an unsteady or unreadable reference.
import { registerPlantedReviewCases } from "../register-planted-review-cases.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeReview } from "../../../../../scripts/report/review-page/review-page.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { frame } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";
import { RUN_FAILED } from "../../../../../scripts/shared/testing/roots.mjs";
import { measure } from "../fixtures/measure-review-fixture.mjs";

const REVIEW_PAIRS_GROUPS_OMITTED_PATTERN =
	/^review: 1 pairs, 1 groups, 0 omitted\b/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN =
	/1 compared, 0 differ, 1 unsteady, 0 broken/;

const SLOW_STATE_PATTERN = /a slow state/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_EXPRESSION =
	/1 compared, 0 differ, 0 unsteady, 0 broken, 1 slow \(passed on a second take\)/;

const BROKEN_FAILED_SECOND_LOAD_PATTERN = /BROKEN .*A failed on a second load/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_TEXT_PATTERN =
	/1 compared, 0 differ, 0 unsteady, 1 broken/;

const BROKEN_RETAKE_FAILED_PATTERN = /BROKEN .*a retake failed/;

const UNSTEADY_CANDIDATE_DIFFERS_ITSELF_PATTERN =
	/UNSTEADY .*the candidate differs from itself/;

const DIFFERS_SITE_PAGE_OPEN_PATTERN =
	/DIFFERS {2}site\/page\.html\?open at 3: frame 1, 1 pixel/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_MATCH =
	/1 compared, 0 differ, 0 unsteady, 0 broken/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_MARKUP_PATTERN =
	/1 compared, 1 differ, 0 unsteady, 0 broken/;

const UNSTEADY_SITE_PAGE_OPEN_PATTERN =
	/UNSTEADY site\/page\.html\?open at 3: the source differs from itself/;

const SIGNAL_PREPARATION_LINE =
	/^(clock pinned|hold signal|signal readiness|capture signal)/;

const RUNNER = "tests/browser/shared/support/frames/compare-frames.mjs";

const cases = [
	{
		runner: "frames",
		steps: ["frame 1", "frame 2"],
		counts: "1 compared, 1 differ, 0 unsteady, 0 broken",
		flags: [],
	},
];

registerPlantedReviewCases(cases, RUNNER);

it("keeps equal frame filenames with their own view, state and image pair", (t) => {
	const first = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "!reference()", state: "?open", width: 3 },
		flags: ["--frames=1"],
	});
	const second = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "reference()", state: "?closed", width: 4 },
		flags: ["--frames=1"],
	});
	for (const [result, address, width, left, right] of [
		[first, "site/page.html?open", "3", frame([0, 0, 0]), frame([0, 255, 0])],
		[
			second,
			"site/page.html?closed",
			"4",
			frame([0, 255, 0]),
			frame([0, 0, 0]),
		],
	]) {
		assert.match(writeReview(result.out), REVIEW_PAIRS_GROUPS_OMITTED_PATTERN);
		const nodes = [
			...listMarkupNodes(
				parseHtml(readFileSync(join(result.out, "review.html"), "utf8")),
			),
		];
		const section = nodes.find((node) => node.name === "section");
		assert.deepEqual(
			[section.attributes["data-state"], section.attributes["data-width"]],
			[address, width],
		);
		const images = nodes
			.filter((node) => node.name === "img")
			.map((node) => node.attributes.src);
		assert.deepEqual(images, [
			"pair-1-A.png",
			"pair-1-B.png",
			"pair-1-diff.png",
		]);
		assert.deepEqual(readFileSync(join(result.out, images[0])), left);
		assert.deepEqual(readFileSync(join(result.out, images[1])), right);
	}
});

it("settles the Sunset registered arrival before every frame take", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			sunset: true,
			state: "#pinpoint",
			changes: "reference() && capture % 2 && !sunsetReady",
			status: 0,
		},
		flags: ["--frames=1"],
	});
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_MATCH);
	assert.deepEqual(
		output.split("\n").filter((line) => line.startsWith("take ")),
		["take A 1", "take B 1", "take A 2"],
	);
	assert.deepEqual(pairs, []);
});

it("holds the registered Balloon signal before every frame take", (t) => {
	const { output } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			balloon: true,
			state: "?screen=question&question-time=120&seconds-left=30",
			status: 0,
		},
		flags: ["--frames=1"],
	});
	const preparation = output
		.split("\n")
		.filter((line) => SIGNAL_PREPARATION_LINE.test(line));
	assert.deepEqual(
		preparation,
		["A", "B", "A"].flatMap(() => [
			"clock pinned true",
			"hold signal true",
			"signal readiness true",
			"capture signal held true",
		]),
	);
});

it("leaves a Balloon question without a requested signal unpinned", (t) => {
	const { output } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			balloon: true,
			state: "?screen=question",
			status: 0,
		},
		flags: ["--frames=1"],
	});
	assert.deepEqual(
		output.split("\n").filter((line) => SIGNAL_PREPARATION_LINE.test(line)),
		["A", "B", "A"].flatMap(() => [
			"clock pinned false",
			"capture signal held false",
		]),
	);
});

it("refuses a Balloon signal reading that did not settle before capture", (t) => {
	const { output } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			balloon: true,
			state: "?screen=question&seconds-left=30",
			signalReady: false,
			status: RUN_FAILED,
		},
		flags: ["--frames=1"],
	});
	assert.match(output, /signal readiness true/);
	assert.doesNotMatch(output, /capture signal held/);
});

it("refuses a Sunset candidate whose first settled capture differs from its next", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			sunset: true,
			state: "#pinpoint",
			changes: "!reference() && capture === 1",
		},
		flags: ["--frames=1"],
	});
	assert.match(output, UNSTEADY_CANDIDATE_DIFFERS_ITSELF_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN);
	assert.equal(pairs.length, 1);
});

it("locates a stable one-pixel difference at the selected address and width", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "!reference()" },
		flags: ["--frames=1"],
	});
	assert.match(output, DIFFERS_SITE_PAGE_OPEN_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_MARKUP_PATTERN);
	assert.deepEqual(
		output.split("\n").filter((line) => line.startsWith("take ")),
		["take A 1", "take B 1", "take A 2", "take B 2", "take A 3"],
	);
	assert.deepEqual(
		pairs.map(({ state, width, pixels }) => [state, width, pixels]),
		[["site/page.html?open", 3, 1]],
	);
});

it("refuses an unsteady reference even when its first frame matched the candidate", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "reference() && capture > 1" },
		flags: ["--frames=1"],
	});
	assert.match(output, UNSTEADY_SITE_PAGE_OPEN_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN);
	assert.deepEqual(
		pairs.map(({ state, width, kind, pixels }) => [state, width, kind, pixels]),
		[["site/page.html?open", 3, "unsteady", 1]],
	);
});

it("verifies the slower reference again before accepting a matching retake", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "reference() && capture !== 2" },
		flags: ["--frames=1"],
	});
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN);
	assert.doesNotMatch(output, SLOW_STATE_PATTERN);
	assert.deepEqual(
		pairs.map(({ kind, pixels }) => [kind, pixels]),
		[["unsteady", 1]],
	);
});

it("credits a slow state when the settled candidate and both settled references agree", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "!reference() && capture === 1", status: 0 },
		flags: ["--frames=1"],
	});
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_EXPRESSION);
	assert.deepEqual(pairs, []);
});

it("refuses an unreadable reference on the required second load", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { loads: "!reference() || capture === 1" },
		flags: ["--frames=1"],
	});
	assert.match(output, BROKEN_FAILED_SECOND_LOAD_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_TEXT_PATTERN);
	assert.deepEqual(pairs, []);
});

it("refuses a slow retake with a script error", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			changes: "!reference() && capture === 1",
			errors: "reference() && capture === 3 ? ['script error'] : []",
		},
		flags: ["--frames=1"],
	});
	assert.match(output, BROKEN_RETAKE_FAILED_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_TEXT_PATTERN);
	assert.deepEqual(pairs, []);
});
