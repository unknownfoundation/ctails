// A window or a page moves focus onto its heading when it opens; a heading is no control, so no site rings it.
import { compactStylesheet } from "../../../../scripts/shared/testing/compact-stylesheet.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { listPublicProducts } from "../../../../src/shared/build/places.mjs";

const apps = new URL("../../../../src/", import.meta.url);

it("no site draws a focus ring on a heading that a window focuses when it opens", () => {
	const sources = buildSourceFileReader();
	const rings = [];
	const scanned = [];
	for (const product of listPublicProducts()) {
		const files = sources
			.listRoleFiles(join("src", product))
			.filter((file) => file.endsWith(".css"));
		assert.ok(files.length, `${product} has stylesheets`);
		for (const file of files) {
			const css = sources.read(file, "utf8");
			if (!css.includes("#about-heading")) continue;
			scanned.push(file);
			for (const [, body] of css.matchAll(
				/#about-heading:focus\s*\{([^}]*)\}/g,
			)) {
				if (!/outline:\s*0/.test(body) || !/box-shadow:\s*none/.test(body))
					rings.push(`${file}: ${body.trim()}`);
			}
		}
	}
	assert.ok(scanned.length, "site stylesheets mention the about heading");
	assert.deepEqual(rings, []);
});

it("a stretched link button keeps its words on its axis and a fitted one keeps its width: a leading slot takes up to the mark\u2019s room from free space only", () => {
	const css = compactStylesheet(
		readFileSync(
			resolveSourceUrl("src/shared/sources/source-links.css"),
			"utf8",
		),
	);
	assert.match(
		css,
		/\.source-link:has\(> svg\)::before \{ content: var\(--source-link-balance, none\); flex: 1 1 0; max-inline-size: var\(--sign\); \}/,
	);
	const sunset = readFileSync(
		resolveSourceUrl(
			new URL("cloudsunset/features/register/views/entry-groups.css", apps),
		),
		"utf8",
	);
	assert.doesNotMatch(sunset, /--source-link-balance:/);
	assert.match(
		css,
		/\.source-link:has\(> svg\) \{ column-gap: var\(--source-mark-gap, var\(--s-2\)\); \}/,
	);
	assert.doesNotMatch(css, /\.source-link > svg \{ position: absolute/);
	assert.match(
		css,
		/inline-size: var\(--source-link-inline-size, fit-content\)/,
	);
});
