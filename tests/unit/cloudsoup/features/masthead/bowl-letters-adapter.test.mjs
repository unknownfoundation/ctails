import assert from "node:assert/strict";
import { it } from "node:test";
import { buildBowlLettersControls } from "../../../../../src/cloudsoup/features/masthead/bowl-letters-adapter.mjs";

it("reports the logo's offset box in the masthead", () => {
	const logo = {
		offsetLeft: 7,
		offsetTop: 2,
		offsetWidth: 72,
		offsetHeight: 71,
	};
	const masthead = {
		querySelector: () => logo,
		dataset: { bowlNames: "S3 EBS" },
	};
	const layout = buildBowlLettersControls(masthead, {});
	assert.equal(layout.logo, logo);
	assert.equal(layout.readNames(), "S3 EBS");
	assert.deepEqual(layout.readBounds(), {
		left: 7,
		top: 2,
		width: 72,
		height: 71,
	});
});
