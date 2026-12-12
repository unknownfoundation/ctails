// Exercise width selection at the geometry command without opening a browser.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { ROOT } from "../../lib/roots.mjs";
import { copySourceFiles } from "../checks/tree.mjs";

it("measures only the requested widths and keeps the Sunset zoom in a default run", (t) => {
	const root = mkdtempSync(join(tmpdir(), "geometry-views-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const folder of ["geometry", "lib"]) {
		mkdirSync(join(root, "tests", folder), { recursive: true });
	}
	cpSync(join(ROOT, "tests/geometry"), join(root, "tests/geometry"), {
		recursive: true,
	});
	for (const name of ["build-reference", "roots", "selection"]) {
		cpSync(
			join(ROOT, "tests/lib", name + ".mjs"),
			join(root, "tests/lib", name + ".mjs"),
		);
	}
	cpSync(
		join(ROOT, "scripts/build/places.mjs"),
		join(root, "scripts/build/places.mjs"),
	);
	copySourceFiles(root);
	writeFileSync(
		join(root, "tests/lib/browser.mjs"),
		`
    export const viewsOf = widths => widths.split(',').map(width => [width, Number(width), 100]);
    export const browser = () => ({
      load(url, { width }) { console.log('opened ' + width); return true; },
      js(script) {
        return /checkSearchField|checkEntrySpacing/.test(script) ? { read: 1, findings: [] } :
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
		join(app, "pages.json"),
		JSON.stringify({ states: [{ page: "cloudsunset/index.html", state: "" }] }),
	);
	for (const [flags, widths] of [
		[["--views=360"], [360]],
		[[], [360, 640, 768, 1440]],
	]) {
		const result = spawnSync(
			process.execPath,
			[
				join(root, "tests/geometry/run.mjs"),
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
