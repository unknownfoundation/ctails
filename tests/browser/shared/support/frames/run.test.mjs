// Exercise the frame runner's sample, page filter and shard together before browser startup.
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { sampledStates } from "./states.mjs";

const NO_VIEW_PATTERN = /^no view 361$/;
const SELECTED_PATTERN = /selected\.html/;
const MISSING_OLD_PATTERN = /^missing: .*\/old\.html$/;
const COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN =
	/0 compared, 0 differ, 0 unsteady, 0 broken$/;
const MISSING_OUTSIDE_PATTERN = /^missing: .*\/outside\.html$/;
const EMPTY_FRAME_SAMPLE_PATTERN = /empty frame sample/;
const STRAY_PATTERN = /stray\.html/;

const runner = fileURLToPath(new URL("./run.mjs", import.meta.url));
const selected = "selected.html",
	outside = "outside.html";
const registry = {
	pages: { [selected]: {}, [outside]: {} },
	states: [
		{ page: selected, state: "" },
		{ page: outside, state: "" },
		{ page: selected, state: "#more", wait: 1200, design: "old.html#more" },
	],
};
const sample = [{ page: selected, reasons: ["Full card"] }];

// The first selected state names its missing file. An empty selection reports zero work.
const run = (site, flags, expectedExit = 2) => {
	const root = buildTestScratch("frame-selection-");
	try {
		for (const [path, value] of [
			[`src/${site}/page-registry.json`, registry],
			["tests/browser/cloudsoup/pages/key-states.json", sample],
		]) {
			const file = join(root, path);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, JSON.stringify(value));
		}
		const result = spawnSync(
			process.execPath,
			[runner, site, `--root=${root}`, `--design=${root}`, ...flags],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, expectedExit, result.stderr + result.stdout);
		return expectedExit === 0 ? result.stdout.trim() : result.stderr.trim();
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
};

describe("frame runner selection", () => {
	it("keeps all states, waits and design addresses from the relocated frame registry", () => {
		assert.deepEqual(sampledStates(registry, sample), [
			registry.states[0],
			registry.states[2],
		]);
		assert.match(
			run("cloudsoup", [`--only=${outside},${selected}`, "--shard=2/2"]),
			MISSING_OLD_PATTERN,
		);
	});

	it("excludes an unsampled Cloud Soup page by default and includes it with --all", () => {
		assert.match(
			run("cloudsoup", [`--only=${outside}`], 0),
			COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN,
		);
		assert.match(
			run("cloudsoup", ["--all", `--only=${outside}`, "--shard=1/2"]),
			MISSING_OUTSIDE_PATTERN,
		);
		assert.match(
			run("cloudsoup", ["--all", `--only=${outside}`, "--shard=2/2"], 0),
			COMPARED_DIFFER_UNSTEADY_BROKEN_PATTERN,
		);
	});

	it("uses every page on another site by default", () => {
		assert.match(
			run("cloudforest", [`--only=${outside}`]),
			MISSING_OUTSIDE_PATTERN,
		);
	});

	it("passes an unknown width to the frame runner before it opens a page", () => {
		assert.match(run("cloudforest", ["--views=361"]), NO_VIEW_PATTERN);
	});

	it("rejects empty samples and pages with no registered state", () => {
		assert.throws(
			() => sampledStates(registry, []),
			new RegExp(EMPTY_FRAME_SAMPLE_PATTERN),
		);
		assert.throws(
			() => sampledStates(registry, [{ page: "stray.html" }]),
			new RegExp(STRAY_PATTERN),
		);
		assert.throws(
			() =>
				sampledStates({ ...registry, states: [registry.states[1]] }, sample),
			new RegExp(SELECTED_PATTERN),
		);
	});
});
