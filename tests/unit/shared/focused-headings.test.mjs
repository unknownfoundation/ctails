// A window or a page moves focus onto its heading when it opens; a heading is no control, so no site rings it.
import { compactStylesheet } from "../../lib/compact-stylesheet.mjs";
import { listSourceNames, resolveSourceUrl } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const apps = new URL("../../../src/", import.meta.url);

it("no site draws a focus ring on a heading that a window focuses when it opens", () => {
	const rings = [];
	for (const product of listSourceNames(apps)) {
		const about = resolveSourceUrl(
			new URL(product + "/components/about/about.css", apps),
		);
		let css;
		try {
			css = readFileSync(about, "utf8");
		} catch {
			continue;
		}
		for (const [, body] of css.matchAll(
			/#about-heading:focus\s*\{([^}]*)\}/g,
		)) {
			// a site's general focus ring may be an outline and a shadow, so both are cleared
			if (!/outline:\s*0/.test(body) || !/box-shadow:\s*none/.test(body))
				rings.push(product + ": " + body.trim());
		}
	}
	assert.deepEqual(rings, []);
});

it("Sunset’s schedule links fill their tiles instead of shrinking to their words", () => {
	const css = readFileSync(
		resolveSourceUrl(
			new URL("cloudsunset/features/register/views/entry-groups.css", apps),
		),
		"utf8",
	);
	assert.match(css, /\.sec-lists ul \{[^}]*--source-link-inline-size: auto/);
	assert.doesNotMatch(css, /\.source-link \{[^}]*inline-size/);
});

it("a stretched link button keeps its words on its axis and a fitted one keeps its width: a leading slot takes up to the mark\u2019s room from free space only", () => {
	const css = compactStylesheet(
		readFileSync(
			resolveSourceUrl("src/shared/views/sources/source-links.css"),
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
