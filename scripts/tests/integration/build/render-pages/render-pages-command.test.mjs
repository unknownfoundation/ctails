import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { renderProductPages } from "../../../../build/render-pages/render-pages.mjs";
import { PAGE_ASSETS } from "../../../../build/render-pages/settings.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const LEADING_TEST_BUILT_SOUND_PATTERN = /^\/\/ Test, built sound/;

const COLOR_SPACE_RED_PATTERN = /color:\s*red/;

const resourceInputs = {
	bundle: BUNDLE_SETTINGS,
	distributionFolder: "dist",
	pageAssets: PAGE_ASSETS,
	support: DELIVERY_SUPPORT,
	environment: {},
	readStamp: () => ({ buildVersion: "1.2.3" }),
};

it("renders each resource and returns it to the same page generator before continuing", async (t) => {
	t.after(stopFixtureTrees);
	const entry = "src/demo/client.mjs";
	const screen = "src/demo/styles/screen.css";
	const root = buildCheckFixtureTree({
		[entry]: "export function startPage() { globalThis.pageStarted = true; }",
		[DELIVERY_SUPPORT.soundPreference]:
			"export function buildSoundPreference({ apiName }) { globalThis.soundApi = apiName; }",
		[screen]: '@import "./rules.css";',
		"src/demo/styles/rules.css": "span { color: red; }",
	});
	const scripts = { entry };
	const observed = [];
	function* render({ settings, argumentsList: args, readStamp: stamp }) {
		assert.ok(settings.renderPages);
		assert.deepEqual(args, ["--sample"]);
		assert.deepEqual(stamp(), { buildVersion: "1.2.3" });
		const sound = yield {
			kind: "sound",
			root,
			scripts,
			settings: { sounds: {} },
			options: { title: "Test", settings: { sounds: {} }, api: "sample" },
		};
		const deferred = yield {
			kind: "deferred",
			root,
			entry,
			options: {
				contents:
					'import { startPage } from "./src/demo/client.mjs"; startPage();',
				output: "demo/client.js",
			},
		};
		const styles = yield {
			kind: "screenStyles",
			root,
			manifest: {
				screenStyles: { "demo/screen.css": screen },
				styles: { layer: "demo" },
			},
		};
		observed.push({ sound, deferred, styles });
		return settings.complete;
	}
	const result = await renderProductPages(["demo", "--sample"], {
		...resourceInputs,
		readSettings: () => ({ renderPages: render, complete: 3 }),
	});
	assert.equal(result, 3);
	assert.equal(observed.length, 1);
	const [{ sound, deferred, styles }] = observed;
	assert.match(sound, LEADING_TEST_BUILT_SOUND_PATTERN);
	const browser = { URLSearchParams };
	runInNewContext(sound, browser);
	assert.equal(browser.soundApi, "sample");
	runInNewContext(deferred, browser);
	assert.equal(browser.pageStarted, true);
	assert.deepEqual(
		styles.map(([path]) => path),
		["demo/screen.css"],
	);
	assert.match(styles[0][1], COLOR_SPACE_RED_PATTERN);
});
