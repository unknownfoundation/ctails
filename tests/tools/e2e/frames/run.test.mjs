// Exercise the frame runner's sample, page filter and shard together before browser startup.
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { sampledStates } from "../../../browser/shared/frames/states.mjs";

const runner = fileURLToPath(
	new URL("../../../e2e/frames/run.mjs", import.meta.url),
);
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
function run(site, flags, expectedExit = 2) {
	const root = buildTestScratch("frame-selection-");
	try {
		for (const [path, value] of [
			[`src/${site}/page-registry.json`, registry],
			["tests/browser/cloudsoup/frames/sample.json", sample],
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
}

describe("frame runner selection", () => {
	it("MV.05 keeps all states, waits and design addresses from the relocated frame registry", () => {
		assert.deepEqual(sampledStates(registry, sample), [
			registry.states[0],
			registry.states[2],
		]);
		assert.match(
			run("cloudsoup", [`--only=${outside},${selected}`, "--shard=2/2"]),
			/^missing: .*\/old\.html$/,
		);
	});

	it("excludes an unsampled Cloud Soup page by default and includes it with --all", () => {
		assert.match(
			run("cloudsoup", [`--only=${outside}`], 0),
			/0 compared, 0 differ, 0 unsteady, 0 broken$/,
		);
		assert.match(
			run("cloudsoup", ["--all", `--only=${outside}`, "--shard=1/2"]),
			/^missing: .*\/outside\.html$/,
		);
		assert.match(
			run("cloudsoup", ["--all", `--only=${outside}`, "--shard=2/2"], 0),
			/0 compared, 0 differ, 0 unsteady, 0 broken$/,
		);
	});

	it("uses every page on another site by default", () => {
		assert.match(
			run("cloudforest", [`--only=${outside}`]),
			/^missing: .*\/outside\.html$/,
		);
	});

	it("passes an unknown width to the frame runner before it opens a page", () => {
		assert.match(run("cloudforest", ["--views=361"]), /^no view 361$/);
	});

	it("rejects empty samples and pages with no registered state", () => {
		assert.throws(() => sampledStates(registry, []), /empty frame sample/);
		assert.throws(
			() => sampledStates(registry, [{ page: "stray.html" }]),
			/stray\.html/,
		);
		assert.throws(
			() =>
				sampledStates({ ...registry, states: [registry.states[1]] }, sample),
			/selected\.html/,
		);
	});
});
