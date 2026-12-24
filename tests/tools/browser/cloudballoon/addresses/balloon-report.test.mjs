// Exercise the source capture action with one visible source region per state.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";

it("RP.01 saves the five Balloon source captures under a run named for each viewport width", (t) => {
	t.after(stopFixtureTrees);
	const paths = [
		"tests/browser/cloudballoon/addresses/balloon.mjs",
		"tests/browser/cloudballoon/addresses/read-covered-links.mjs",
		"tests/browser/cloudballoon/addresses/balloon-review.mjs",
		"tests/browser/cloudballoon/addresses/verdict-evidence.mjs",
		"tests/browser/cloudballoon/look/balloon-window-actions.mjs",
		"tests/browser/shared/addresses/source-targets.mjs",
		"scripts/shared/repository/report-run.mjs",
		"scripts/shared/testing/roots.mjs",
		"scripts/shared/testing/build-reference.mjs",
		"scripts/shared/repository/product-discovery.mjs",
	];
	const site = buildCheckFixtureTree(
		Object.fromEntries(
			paths.map((path) => [
				path,
				readFileSync(
					new URL("../../../../../" + path, import.meta.url),
					"utf8",
				),
			]),
		),
	);
	const run = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"--eval",
			`
    import { balloonActionCases } from './tests/browser/cloudballoon/addresses/balloon.mjs';
    const url = 'file:///cloudballoon/index.html';
    for (const width of [360, 1440]) {
      let state;
      const page = {
        open(address) { state = new URL(address).searchParams.get('state'); },
        until() {},
        read(expression) { return expression.constructor.name === 'AsyncFunction' ? true : 1; },
      };
      const tab = { frame: () => Buffer.from(state + ' ' + width) };
      const [, capture] = balloonActionCases({ tab, page, url, reachedState: () => true, width })
        .find(([name]) => name === 'Capture verdict and review source regions');
      await capture();
    }
  `,
		],
		{ cwd: site, encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stderr + run.stdout);
	const reports = join(realpathSync(site), "reports/frames");
	assert.ok(
		existsSync(reports),
		"Balloon source captures belong under reports/frames",
	);
	const folders = readdirSync(reports);
	assert.equal(folders.length, 2);
	const states = [
		"end",
		"evidence",
		"paired-evidence",
		"paired-services",
		"sources",
	];
	for (const width of [360, 1440]) {
		const name = folders.find((folder) =>
			folder.includes("-cloudballoon-source-" + width + "-"),
		);
		assert.match(
			name ?? "",
			new RegExp("Z-cloudballoon-source-" + width + "-[0-9]+$"),
		);
		const folder = join(reports, name);
		assert.ok(
			run.stdout.includes("Balloon source frames: " + folder),
			run.stdout,
		);
		assert.deepEqual(
			readdirSync(folder).sort(),
			states.map((state) => state + "-1.png"),
		);
		for (const state of states)
			assert.equal(
				readFileSync(join(folder, state + "-1.png"), "utf8"),
				state + " " + width,
			);
	}
});
