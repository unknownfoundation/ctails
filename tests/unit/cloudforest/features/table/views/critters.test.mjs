// The real table owl has an accessible name and its supplied drawing.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderCritters,
	renderTableOwl,
} from "../../../../../../src/cloudforest/features/table/views/critters.mjs";
import { read as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const PINE_BACK_GOLD_GREEN_PATTERN = /pine-back.*pine-gold.*pine-green/s;

const CLASS_HEDGEHOG_CLOUD_USE_PATTERN =
	/class="hedgehog-cloud"[^>]*><use href="#family-cloud"/;

const CLASS_CRITTER_CRITTER_OWL_PATTERN =
	/class="critter critter-owl"[^>]* type="button" aria-label/;

const HREF_FAMILY_CLOUD_PATTERN = /href="#family-cloud"/;

it("labels the owl control with the supplied words", () => {
	const owl = renderTableOwl({
		renderWord: () => "Replay speech",
		renderDrawing: () => "<svg/>",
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
			read("features/table/views/critters.mjs"),
			CLASS_HEDGEHOG_CLOUD_USE_PATTERN,
		);
	});

	it("hides the pointing-only Forest animals from the Tab order and accessibility tree", () => {
		const renderDrawing = () => "<svg/>";
		const markup = renderCritters({ renderDrawing });
		const decorative = markup
			.split("\n")
			.filter((line) => line.includes('class="critter critter-'));
		assert.equal(
			decorative.filter((line) =>
				line.includes('tabindex="-1" aria-hidden="true"'),
			).length,
			2,
		);
		assert.match(
			renderTableOwl({ renderWord: () => "Replay speech", renderDrawing }),
			CLASS_CRITTER_CRITTER_OWL_PATTERN,
		);
	});
}
