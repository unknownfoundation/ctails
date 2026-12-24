import assert from "node:assert/strict";
import { it } from "node:test";
import { runStylesheetBuild } from "../../../../build/stylesheets/stylesheets.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { buildStylesheetBundle } from "../../../../shared/delivery/build-stylesheet-bundle.mjs";
import { buildStylesheetValues } from "../../../../shared/testing/fixtures/stylesheet-values.mjs";

const SHARED_LAYER_SUMMARY_PATTERN = /2 sources in one layer.*0 faults/;

const NARROW_CARD_PLATE_WIDTH_PATTERN =
	/@container card \(max-width: 55\.999em\) \{ \.plate \{ width: auto; \} \}/;

it("reports usage when no stylesheet is registered and preserves a failed bundle diagnostic", async () => {
	const effects = { bundle: assert.fail, publish: assert.fail };
	assert.deepEqual(await runStylesheetBuild("example", undefined, effects), {
		code: 2,
		line: "usage: node scripts/build/stylesheets/stylesheets.mjs <site>",
	});

	const result = await runStylesheetBuild(
		"example",
		{ out: "example/app.css" },
		{
			...effects,
			bundle: () => Promise.reject(new Error("bundle failed")),
		},
	);
	assert.deepEqual(result, { code: 1, line: "bundle failed" });
});

it("keeps the configured stylesheet order and writes the same bytes on repeat builds", async () => {
	const product = "cloudsoup";
	const styles = {
		entry: "src/cloudsoup/styles/app.css",
		layer: product,
		out: `${product}/style.css`,
	};
	const values = buildStylesheetValues({
		"src/shared/z.css": ".first { color: red; }",
		"src/shared/a.css": ".second { color: blue; }",
		[styles.entry]:
			'@import "../../shared/z.css";\n@import "../../shared/a.css";',
	});
	const writes = [];
	const run = () =>
		runStylesheetBuild(product, styles, {
			bundle: ({ entry, layer }) =>
				buildStylesheetBundle(values.root, entry, {
					layer,
					stylesheetOptions: { registerLayer: true, bundle: BUNDLE_SETTINGS },
					readInputs: values,
				}),
			publish: (out, css) => writes.push({ out, css }),
		});

	const first = await run();
	assert.equal(first.code, 0);
	assert.match(first.line, SHARED_LAYER_SUMMARY_PATTERN);
	assert.deepEqual(writes[0].css.match(/color: (?:red|blue)/g), [
		"color: red",
		"color: blue",
	]);
	assert.equal(writes[0].out, "cloudsoup/style.css");
	assert.deepEqual(await run(), first);
	assert.deepEqual(writes[1], writes[0]);
});

it("resolves a named container query without altering its width predicate", async () => {
	const entry = "src/cloudsoup/styles/app.css";
	const readInputs = buildStylesheetValues({
		[entry]: '@import "./tokens.mjs";\n@import "./card.css";',
		"src/cloudsoup/styles/tokens.mjs": `export default { items: [
			{ selector: ":root", tokens: [{ name: "--condition-card", $value: "(max-width: 55.999em)" }] },
		] };`,
		"src/cloudsoup/styles/card.css":
			"@container card (--condition-card) { .plate { width: auto; } }",
	});
	const result = await buildStylesheetBundle(readInputs.root, entry, {
		layer: "cloudsoup",
		stylesheetOptions: { bundle: BUNDLE_SETTINGS },
		readInputs,
	});
	assert.match(result.css, NARROW_CARD_PLATE_WIDTH_PATTERN);
});
