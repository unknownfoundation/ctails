// Exercise width selection at the geometry command without opening a browser.
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { writeSourceFiles } from "../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import {
	checkEntrySpacing,
	checkSearchField,
} from "../../../browser/cloudsunset/geometry/sunset.mjs";

it("measures only the requested widths and keeps the Sunset zoom in a default run", (t) => {
	const root = buildTestScratch("geometry-views-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const folder of ["geometry", "lib"]) {
		mkdirSync(join(root, "tests", folder), { recursive: true });
	}
	cpSync(join(ROOT, "tests/e2e/geometry"), join(root, "tests/e2e/geometry"), {
		recursive: true,
	});
	for (const path of [
		"tests/browser/shared/geometry/run.mjs",
		"tests/browser/shared/browser-session.mjs",
		"tests/browser/shared/score.mjs",
		"tests/browser/shared/animation-ids.mjs",
		"tests/browser/shared/viewports.mjs",
		"scripts/shared/testing/build-reference.mjs",
		"scripts/shared/testing/roots.mjs",
		"tests/browser/shared/selection.mjs",
		"tests/browser/shared/geometry/judge.mjs",
		"tests/browser/shared/geometry/measure.mjs",
		"tests/browser/cloudballoon/geometry/balloon.mjs",
		"tests/browser/cloudsunset/geometry/sunset.mjs",
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		cpSync(join(ROOT, path), join(root, path));
	}
	cpSync(
		join(ROOT, "scripts/shared/repository/product-discovery.mjs"),
		join(root, "scripts/shared/repository/product-discovery.mjs"),
	);
	writeSourceFiles(root);
	mkdirSync(join(root, "tests/e2e/lib"), { recursive: true });
	writeFileSync(
		join(root, "tests/e2e/lib/browser.mjs"),
		`
    export const viewsOf = widths => widths.split(',').map(width => [width, Number(width), 100]);
    export const browser = () => ({
      load(url, { width }) { console.log('opened ' + width); return true; },
      js(script) {
        return ${JSON.stringify([checkEntrySpacing, checkSearchField].map(String))}.some(probe => script.includes(probe)) ? { read: 1, findings: [] } :
          { scrollWidth: 0, elements: [] };
      },
      errors: () => [], close() {},
    });
  `,
	);
	const app = join(root, "src/cloudsunset");
	mkdirSync(app, { recursive: true });
	mkdirSync(join(root, "dist/cloudsunset"), { recursive: true });
	writeFileSync(
		join(root, "dist/cloudsunset/index.html"),
		"<title>Geometry fixture</title>",
	);
	writeFileSync(
		join(app, "page-registry.json"),
		JSON.stringify({ states: [{ page: "cloudsunset/index.html", state: "" }] }),
	);
	for (const [flags, widths] of [
		[["--views=360"], [360]],
		[[], [360, 640, 768, 1440]],
	]) {
		const result = spawnSync(
			process.execPath,
			[
				join(root, "tests/e2e/geometry/run.mjs"),
				"cloudsunset",
				"--root=" + root,
				...flags,
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.deepEqual(
			[...result.stdout.matchAll(/^opened (\d+)$/gm)].map((match) =>
				Number(match[1]),
			),
			widths,
		);
		assert.match(
			result.stdout,
			new RegExp("1 states × " + widths.length + " views.*0 findings"),
		);
	}
});
