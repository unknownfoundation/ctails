// Exercise the source capture action with one visible source region per state.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../scripts/shared/testing/fixtures/check-tree.mjs";

it("saves the five Balloon source captures under a run named for each viewport width", (t) => {
	t.after(stopFixtureTrees);
	const paths = [
		"tests/browser/cloudballoon/support/quiz-actions.mjs",
		"tests/browser/shared/support/addresses/read-covered-links.mjs",
		"tests/browser/cloudballoon/support/verdict-links.mjs",
		"tests/browser/cloudballoon/support/verdict-evidence.mjs",
		"tests/browser/cloudballoon/support/balloon-window-actions.mjs",
		"tests/browser/cloudballoon/support/balloon-answer-actions.mjs",
		"tests/browser/cloudballoon/support/read-first-row-pixels.mjs",
		"tests/browser/cloudballoon/support/balloon-static-reading.mjs",
		"tests/browser/shared/support/dispatch-mouse-press.mjs",
		"tests/browser/cloudballoon/support/build-balloon-evidence-and-saved-answer-cases.mjs",
		"tests/browser/cloudballoon/support/build-balloon-artwork-and-clock-cases.mjs",
		"tests/browser/cloudballoon/support/build-balloon-choice-and-recovery-cases.mjs",
		"tests/browser/cloudballoon/support/build-balloon-setup-and-question-action-cases.mjs",
		"tests/browser/cloudballoon/support/build-balloon-verdict-evidence-cases.mjs",
		"tests/browser/cloudballoon/support/build-balloon-result-and-source-cases.mjs",
		"tests/browser/shared/support/addresses/source-targets.mjs",
		"scripts/shared/repository/report-run.mjs",
		"scripts/shared/testing/roots.mjs",
		"scripts/shared/build-comparison/build-reference.mjs",
		"scripts/shared/repository/product-discovery.mjs",
	];
	const site = buildCheckFixtureTree(
		Object.fromEntries(
			paths.map((path) => [
				path,
				readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8"),
			]),
		),
	);
	const run = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"--eval",
			`
    import { balloonActionCases } from './tests/browser/cloudballoon/support/quiz-actions.mjs';
    const url = 'file:///cloudballoon/index.html';
    for (const width of [360, 1440]) {
      let state;
      const page = {
        open(address) { state = new URL(address).searchParams.get('state'); },
        until() {},
        read(expression) { return expression.constructor.name === 'AsyncFunction' ? true : 1; },
      };
      const tab = { captureFrame: () => Buffer.from(state + ' ' + width) };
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
		const name = folders.find((candidateFolder) =>
			candidateFolder.includes(`-cloudballoon-source-${width}-`),
		);
		assert.match(
			name ?? "",
			new RegExp(`Z-cloudballoon-source-${width}-[0-9]+$`),
		);
		const folder = join(reports, name);
		assert.ok(
			run.stdout.includes(`Balloon source frames: ${folder}`),
			run.stdout,
		);
		assert.deepEqual(
			readdirSync(folder).sort(),
			states.map((state) => `${state}-1.png`),
		);
		for (const state of states)
			assert.equal(
				readFileSync(join(folder, `${state}-1.png`), "utf8"),
				`${state} ${width}`,
			);
	}
});
