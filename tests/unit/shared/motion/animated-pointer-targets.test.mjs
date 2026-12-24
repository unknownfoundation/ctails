// Each product declares the targets the family pointer effect handles.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";

const DATA_ANIMATED_PRESS_PATTERN = /data-animated-press/;

it("declares the animated pointer targets on all four sites", () => {
	const sources = [
		["cloudsoup", "build/templates/presentation.mjs"],
		["cloudballoon", "assets/drawings/aerostat.svg"],
		["cloudballoon", "assets/drawings/sun.svg"],
		["cloudballoon", "assets/drawings/masthead-logo.svg"],
		["cloudforest", "features/table/views/critters.mjs"],
		["cloudsunset", "features/scene/views/sky.mjs"],
		["cloudsunset", "assets/drawings/heron.svg"],
		["cloudsunset", "assets/drawings/heron-asleep.svg"],
		["cloudsunset", "assets/drawings/masthead-logo.svg"],
	];
	for (const [app, path] of sources)
		assert.match(
			readFileSync(resolveSourceUrl(`src/${app}/${path}`), "utf8"),
			DATA_ANIMATED_PRESS_PATTERN,
			`${app}/${path}`,
		);
});
