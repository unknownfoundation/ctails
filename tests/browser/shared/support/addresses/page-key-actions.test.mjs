// Exercise the keyboard suite's file output with a browser double so the report rule can run without Chrome.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

const PASS_PATTERN = /^# pass 6$/m;

const OUTPUT_MUST_BE_REPORTS_PATTERN = /output must be in reports\/frames/;

const FIXTURE_BROWSER_OPENED_PATTERN = /fixture browser opened/;

it("saves optional Forest and Balloon keyboard frames at both widths in the frames kind", (t) => {
	t.after(stopFixtureTrees);
	const paths = [
		"tests/browser/shared/journeys/keyboard-actions.test.mjs",
		"tests/browser/shared/support/addresses/page-keys.mjs",
		"tests/browser/shared/support/look/catalogue-page.mjs",
		"scripts/shared/repository/report-run.mjs",
	];
	const source = Object.fromEntries(
		paths.map((path) => [
			path,
			readFileSync(new URL(`../../../../../${path}`, import.meta.url), "utf8"),
		]),
	);
	const site = buildCheckFixtureTree({
		"scripts/shared/config/report-folders.mjs": readFileSync(
			new URL(
				"../../../../../scripts/shared/config/report-folders.mjs",
				import.meta.url,
			),
			"utf8",
		),
		...source,
		"tests/browser/shared/support/addresses/page.mjs":
			"export const addressPage = tab => tab;",
		"tests/browser/shared/support/addresses/registered.mjs":
			"export const reachedState = () => true;",
		"tests/browser/shared/support/register-case.mjs": `import { it, describe, before, after } from "node:test"; export const test = Object.assign(it, { describe, beforeAll: before, afterAll: after }); export const usingBrowser = (work) => work;`,
		"tests/browser/shared/support/browser-session.mjs": `
      export async function browser() {
        process.stdout.write('fixture browser opened\\n');
        let url, width;
        return {
          setViewport(view) { width = view.width; },
          open(address) { url = new URL(address); },
          until() {}, key() {}, settle() {}, close() {},
          read(expression) {
            const script = String(expression);
            if (script.includes('document.activeElement.id')) return 'set-heading';
            if (/sessionStorage\\.getItem\\(["']result-action["']\\)/.test(script)) {
              return 'Start new';
            }
            if (script.includes('Boolean(document.activeElement.closest')) return false;
            if (script.includes('=> window.pageActionClicked')) return true;
          },
          captureFrame() { return Buffer.from(url.pathname.split('/').at(-2) + ' ' + width); },
        };
      }
    `,
	});
	const env = { ...process.env };
	Reflect.deleteProperty(env, "NODE_TEST_CONTEXT");
	const run = (frames) =>
		spawnSync(
			process.execPath,
			[
				"--test",
				"--test-reporter=tap",
				"--test-name-pattern=last-card at the first setting|Balloon.s Start new action",
				"tests/browser/shared/journeys/keyboard-actions.test.mjs",
			],
			{ cwd: site, encoding: "utf8", env: { ...env, PAGE_KEY_FRAMES: frames } },
		);
	const disabled = run("");
	assert.equal(disabled.status, 0, disabled.stdout + disabled.stderr);
	assert.match(disabled.stdout, PASS_PATTERN);
	assert.ok(!existsSync(join(site, "reports")));

	const supplied = join(site, "outside");
	mkdirSync(supplied);
	const refused = run(supplied);
	assert.equal(refused.status, 1, refused.stdout + refused.stderr);
	assert.match(refused.stdout, OUTPUT_MUST_BE_REPORTS_PATTERN);
	assert.doesNotMatch(refused.stdout, FIXTURE_BROWSER_OPENED_PATTERN);
	assert.deepEqual(readdirSync(supplied), []);

	const folder = "reports/frames/keyboard";
	const enabled = run(folder);
	assert.equal(enabled.status, 0, enabled.stdout + enabled.stderr);
	assert.match(enabled.stdout, PASS_PATTERN);
	const expected = new Map();
	for (const width of [360, 1440]) {
		for (const side of ["before", "after"]) {
			expected.set(
				`forest-setup-${side}-space-${width}.png`,
				`cloudforest ${width}`,
			);
			for (const state of ["end", "summit"]) {
				expected.set(
					`balloon-${state}-${side}-space-${width}.png`,
					`cloudballoon ${width}`,
				);
			}
		}
	}
	assert.deepEqual(
		readdirSync(join(site, folder)).sort(),
		[...expected.keys()].sort(calculateTextOrder),
	);
	for (const [name, bytes] of expected)
		assert.equal(readFileSync(join(site, folder, name), "utf8"), bytes);
});
