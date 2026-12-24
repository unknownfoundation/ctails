// The motion runner indexes every planted difference, holds each instant of an arrival and of a timed interaction and finds the changed middle instant.
import { registerPlantedReviewCases } from "../register-planted-review-cases.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { reportFixture } from "../../../../../scripts/shared/testing/fixtures/report-fixture.mjs";
import { folder } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";
import { state, scene, plant } from "../fixtures/plant-review-runner.mjs";
import { measure } from "../fixtures/measure-review-fixture.mjs";

const DIFFERS_MS_PATTERN = /DIFFERS .*300 ms/;

const HELD_PATTERN = /^held 900$/m;

const DIFFERS_MS_EXPRESSION = /DIFFERS .* (?:0|900) ms/;

const HELD_EXPRESSION = /^held 0$/m;

const COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN =
	/3 compared, 1 differ, 0 unsteady, 0 broken/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_EXPRESSION =
	/1 compared, 0 differ, 0 unsteady, 1 broken/;

const WALK_DID_NOT_REACH_PATTERN = /the walk did not reach its settled day/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_TEXT_PATTERN =
	/1 compared, 0 differ, 0 unsteady, 0 broken/;

const COMPARED_DIFFER_UNSTEADY_BROKEN_MATCH =
	/1 compared, 1 differ, 0 unsteady, 0 broken/;

const RUNNER = "tests/browser/shared/support/motion/run.mjs";

const cases = [
	{
		runner: "motion",
		steps: ["site/page.html?open, 0 ms", "site/page.html?open, 300 ms"],
		counts: "2 compared, 2 differ, 0 unsteady, 0 broken",
		flags: ["--no-scenes", "--at=0,300"],
	},
];

registerPlantedReviewCases(cases, RUNNER);

it("captures every selected arrival and timed interaction", (t) => {
	const dir = folder(t);
	plant(dir, RUNNER);
	const omittedPage = "site/omitted.html";
	const arrivals = [
		"cloudsoup",
		"cloudsunset",
		"cloudballoon",
		"cloudforest",
	].map((site) => ({
		page: state.page,
		state: `?${site}`,
		plays: site,
	}));
	mkdirSync(join(dir, "src/site"), { recursive: true });
	writeFileSync(
		join(dir, "src/site/page-registry.json"),
		JSON.stringify({
			states: [...arrivals, { page: omittedPage, state: "", plays: "omitted" }],
			pages: { [state.page]: {}, [omittedPage]: {} },
		}),
	);
	const interactions = ["verdict", "expiry", "extension", "report"].map(
		(name, i) => ({
			...scene,
			name,
			state: "?cloudballoon",
			at: [100 * (i + 1), 100 * (i + 1) + 50],
		}),
	);
	mkdirSync(join(dir, "tests/browser/site/motion"), { recursive: true });
	writeFileSync(
		join(dir, "tests/browser/site/motion/scenes.json"),
		JSON.stringify(interactions),
	);
	const capture = (...flags) => {
		const out = reportFixture(t, "frames");
		const result = spawnSync(
			process.execPath,
			[
				"--input-type=module",
				"-e",
				`import { compareMotion } from ${JSON.stringify(join(dir, RUNNER))}; process.exitCode = await compareMotion(process.argv.slice(1));`,
				"--",
				"site",
				`--root=${dir}`,
				`--design=${join(dir, "design")}`,
				"--views=3",
				`--only=${state.page}`,
				`--out=${out}`,
				...flags,
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		return JSON.parse(readFileSync(join(out, "index.json"))).pairs.map(
			({ state: targetState, step, width }) => [targetState, step, width],
		);
	};
	assert.deepEqual(capture("--at=0,30"), [
		...arrivals.flatMap(({ page, state: targetState }) =>
			[0, 30].map((at) => [
				page + targetState,
				`${page + targetState}, ${at} ms`,
				3,
			]),
		),
		...interactions.flatMap(({ page, state: targetState, name, at }) =>
			at.map((time) => [page + targetState, `${name}, ${time} ms`, 3]),
		),
	]);
});

it("finds the changed middle instant while the first and last instants agree", (t) => {
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { changes: "!reference() && moment === 300" },
		flags: ["--at=0,300,900", "--no-scenes"],
	});
	assert.match(output, DIFFERS_MS_PATTERN);
	assert.doesNotMatch(output, DIFFERS_MS_EXPRESSION);
	assert.match(output, HELD_EXPRESSION);
	assert.match(output, HELD_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN);
	assert.deepEqual(
		pairs.map(({ state: targetState, width, step, pixels }) => [
			targetState,
			width,
			step,
			pixels,
		]),
		[["site/page.html?open", 3, "site/page.html?open, 300 ms", 1]],
	);
});

it("held motion tolerates the same sparse edge smoothing only at matching layout", (t) => {
	const settings = {
		width: 1000,
		frame:
			"frame(Array.from({ length: 1000 }, (_, x) => x < 500 ? 0 : x === 500 ? (reference() ? 128 : 132) : 255))",
	};
	const matching = measure({
		t,
		runnerFile: RUNNER,
		browserCode: { ...settings, status: 0 },
		flags: ["--at=600", "--no-scenes"],
	});
	assert.match(matching.output, COMPARED_DIFFER_UNSTEADY_BROKEN_TEXT_PATTERN);
	const different = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			...settings,
			layout: 'reference() ? ["before"] : ["changed"]',
		},
		flags: ["--at=600", "--no-scenes"],
	});
	assert.match(different.output, COMPARED_DIFFER_UNSTEADY_BROKEN_MATCH);
});

it("compares the final walk only after it settles on the declared day", (t) => {
	const final = {
		...scene,
		steps: [],
		at: [0, 900, "settled"],
		settledDay: "2027-06-01",
	};
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			scene: final,
			day: final.settledDay,
			changes: "!reference() && sunsetReady",
		},
		flags: ["--no-plays"],
	});
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN);
	assert.deepEqual(
		pairs.map((pair) => pair.step),
		[`${final.name}, settled final`],
	);
});

it("refuses a final walk that settles on a different day", (t) => {
	const final = {
		...scene,
		steps: [],
		at: ["settled"],
		settledDay: "2027-06-01",
	};
	const { output, pairs } = measure({
		t,
		runnerFile: RUNNER,
		browserCode: {
			scene: final,
			day: "2027-05-01",
		},
		flags: ["--no-plays"],
	});
	assert.match(output, WALK_DID_NOT_REACH_PATTERN);
	assert.match(output, COMPARED_DIFFER_UNSTEADY_BROKEN_EXPRESSION);
	assert.deepEqual(pairs, []);
});
