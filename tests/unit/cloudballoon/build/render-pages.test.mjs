import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPages } from "../../../../src/cloudballoon/build/render-pages.mjs";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";

const CLOUDBALLOON_CONFIG_SOUNDS_PATTERN = /cloudballoon\/config\/sounds\.mjs$/;

it("requests Balloon sound with the configured delivery API before writing parts", () => {
	const scripts = { entry: "src/cloudballoon/app.mjs" };
	const renderer = renderPages({
		settings: { scripts },
		argumentsList: [],
		readStamp: () => ({}),
		pageAssets: PAGE_ASSETS,
	});
	const request = renderer.next().value;
	assert.equal(request.kind, "sound");
	assert.equal(request.scripts, scripts);
	assert.equal(request.options.api, "balloonSound");
	assert.match(
		request.options.settingsFile,
		CLOUDBALLOON_CONFIG_SOUNDS_PATTERN,
	);
	renderer.return();
});
