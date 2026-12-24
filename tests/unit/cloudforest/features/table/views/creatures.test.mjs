// The real table owl has an accessible name and its supplied drawing.

import { read as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderCreatures,
	renderTableOwl,
} from "../../../../../../src/cloudforest/features/table/views/creatures.mjs";

const PINE_BACK_GOLD_GREEN_PATTERN = /pine-back.*pine-gold.*pine-green/s;
const CLASS_HEDGEHOG_CLOUD_USE_PATTERN =
	/class="hedgehog-cloud"[^>]*><use href="#family-cloud"/;
const CLASS_CRITTER_CREATURE_OWL_PATTERN =
	/class="critter creature-owl"[^>]* type="button" aria-label/;
const DATA_ANIMATED_PRESS_PATTERN = /data-animated-press/;
const HREF_FAMILY_CLOUD_PATTERN = /href="#family-cloud"/;

it("labels the owl control with the supplied words", () => {
	const owl = renderTableOwl({
		renderWord: () => "Replay speech",
		drawing: () => "<svg/>",
	});
	assert.ok(
		owl.includes('type="button" aria-label="Replay speech"><svg/></button>'),
	);
});

{
	const read = readOwnedSource;

	it("removes the grove cloud and keeps its trees and the hedgehog’s cloud", () => {
		const grove = read("assets/drawings/grove-left.svg");
		assert.doesNotMatch(grove, HREF_FAMILY_CLOUD_PATTERN);
		assert.match(grove, PINE_BACK_GOLD_GREEN_PATTERN);
		assert.match(
			read("features/table/views/creatures.mjs"),
			CLASS_HEDGEHOG_CLOUD_USE_PATTERN,
		);
	});

	it("hides the pointing-only Forest animals from the Tab order and accessibility tree", () => {
		const drawing = () => "<svg/>";
		const markup = renderCreatures({ drawing });
		const decorative = markup
			.split("\n")
			.filter((line) => line.includes('class="critter creature-'));
		assert.equal(
			decorative.filter((line) =>
				line.includes('tabindex="-1" aria-hidden="true"'),
			).length,
			2,
		);
		assert.match(
			renderTableOwl({ renderWord: () => "Replay speech", drawing }),
			CLASS_CRITTER_CREATURE_OWL_PATTERN,
		);
	});

	it("declares the animated pointer targets on all four sites", () => {
		const sources = [
			["cloudsoup", "features/masthead/masthead-view.mjs"],
			["cloudballoon", "assets/drawings/aerostat.svg"],
			["cloudballoon", "assets/drawings/sun.svg"],
			["cloudballoon", "assets/drawings/masthead-logo.svg"],
			["cloudforest", "features/table/views/creatures.mjs"],
			["cloudsunset", "features/scene/views/sky.mjs"],
			["cloudsunset", "assets/drawings/heron.svg"],
			["cloudsunset", "assets/drawings/heron-asleep.svg"],
			["cloudsunset", "assets/drawings/masthead-logo.svg"],
		];
		for (const [app, path] of sources)
			assert.match(
				read(`../${app}/${path}`),
				DATA_ANIMATED_PRESS_PATTERN,
				`${app}/${path}`,
			);
	});
}
