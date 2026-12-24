import assert from "node:assert/strict";
import { LEFT_OUT_REPORT_FILE } from "../../../../../src/shared/build/select-held-records.mjs";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { it } from "node:test";

import { renderProductPages } from "../../../../build/render-pages/render-pages.mjs";
import { PAGE_ASSETS } from "../../../../build/render-pages/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";
import { readCheckoutAsSourceValues } from "../../../../shared/testing/fixtures/checkout-source-values.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";

const TRAILING_DIST_CLOUDSUNSET_INDEX_HTML_PATTERN =
	/dist\/cloudsunset\/index\.html$/;
const WROTE_INDEX_HTML_PATTERN = /wrote index\.html/;
const DIGIT_4_2_PATTERN = /\d{4}-\d{2}-\d{2}/;

const resourceInputs = {
	bundle: BUNDLE_SETTINGS,
	distributionFolder: "dist",
	pageAssets: PAGE_ASSETS,
	support: DELIVERY_SUPPORT,
	environment: {},
	readStamp: () => ({ buildVersion: "1.2.3" }),
};

it("reports an unrecognized page resource before the generator continues", async () => {
	function* render() {
		yield { kind: "stray" };
		assert.fail("the generator continued after an unrecognized resource");
	}
	await assert.rejects(
		renderProductPages(["demo"], {
			...resourceInputs,
			readSettings: () => ({ renderPages: render }),
		}),
		{ message: "Unrecognized page build resource stray" },
	);
});

it("keeps the checked day in the Sunset page and out of its summary", async (t) => {
	const day = "2026-11-26";
	const written = new Map();
	const lines = [];
	t.after(readCheckoutAsSourceValues(t));
	t.mock.method(fs, "mkdirSync", () => undefined);
	t.mock.method(fs, "writeFileSync", (path, html) => written.set(path, html));
	t.mock.method(process.stdout, "write", (line) => {
		lines.push(line);
		return true;
	});
	t.mock.method(process.stderr, "write", (line) => {
		lines.push(line);
		return true;
	});
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	});
	syncBuiltinESMExports();
	const { renderPages } = await import(
		"../../../../../src/cloudsunset/build/render-pages.mjs"
	);

	const result = await renderProductPages(
		["cloudsunset", `--checked-on=${day}`],
		{
			distributionFolder: REPOSITORY_LAYOUT.distributionFolder,
			pageAssets: PAGE_ASSETS,
			buildResource: () =>
				assert.fail("the Sunset page declares no generated resource"),
			readStamp: () => ({ buildVersion: "1.0.0" }),
			readSettings: (site) => {
				assert.equal(site, "cloudsunset");
				return { renderPages };
			},
		},
	);
	assert.equal(result, 0, lines.join("\n"));
	// The build also writes its report of what it left out.
	const pages = [...written].filter(
		([path]) => !path.endsWith(LEFT_OUT_REPORT_FILE),
	);
	assert.equal(pages.length, 1);
	const [[file, page]] = pages;
	assert.match(file, TRAILING_DIST_CLOUDSUNSET_INDEX_HTML_PATTERN);
	assert.ok(page.includes(day));
	assert.match(lines.join("\n"), WROTE_INDEX_HTML_PATTERN);
	assert.doesNotMatch(lines.join("\n"), DIGIT_4_2_PATTERN);
});
