// The real table owl has an accessible name and its supplied drawing.

import { read as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderCreatures,
	renderTableOwl,
} from "../../../../../../src/cloudforest/features/table/views/creatures.mjs";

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
		assert.doesNotMatch(grove, /href="#family-cloud"/);
		assert.match(grove, /pine-back.*pine-gold.*pine-green/s);
		assert.match(
			read("features/table/views/creatures.mjs"),
			/class="hedgehog-cloud"[^>]*><use href="#family-cloud"/,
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
			/class="critter creature-owl"[^>]* type="button" aria-label/,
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
				read("../" + app + "/" + path),
				/data-animated-press/,
				app + "/" + path,
			);
	});
}
