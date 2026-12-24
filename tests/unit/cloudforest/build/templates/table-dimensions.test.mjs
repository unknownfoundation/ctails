// The printed deck arrow uses the same dimensions as live drawing.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readPageSettings,
	tableLayoutSettings as tableLayout,
} from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	buildTableDimensions,
	heapDimensionsStyle,
	tableDimensionsStyle,
} from "../../../../../src/cloudforest/build/templates/table-dimensions.mjs";

it("projects the configured deck-arrow size and travel into the heap", () => {
	readPageSettings();
	buildTableDimensions();
	const { size, travel } = tableLayout.centre.deckArrow;
	assert.ok(heapDimensionsStyle.includes(`--deck-arrow-size:${size}px`));
	assert.ok(heapDimensionsStyle.includes(`--deck-arrow-travel:${travel}px`));
});

it("keeps every layout-driven first-paint token equal to the literal settings", () => {
	readPageSettings();
	buildTableDimensions();
	const values = Object.fromEntries(
		[tableDimensionsStyle, heapDimensionsStyle]
			.join(";")
			.split(";")
			.map((property) => property.split(":")),
	);
	const {
		plateBar,
		cardTilt,
		cardHeightShare,
		critters,
		turnLight,
		centre,
		air,
	} = tableLayout;
	const expected = {
		"--laid-tilt": `${cardTilt.turn}deg`,
		"--card-height-share": String(cardHeightShare),
		"--light-pool-share": String(turnLight.poolHeightShare),
		"--lantern-foot-share": String(centre.lanternFootShare),
		"--owl-speech-width": `${critters.owl.speech.width}px`,
		"--owl-speech-gap": `${critters.owl.speech.gap}px`,
		"--plate-bar-offset": `${plateBar.offset}px`,
		"--rung-bar-offset": `${plateBar.rungOffset}px`,
		"--bar-icon": `${plateBar.icon}px`,
		"--bar-mark": `${plateBar.mark}px`,
		"--bar-mark-gap": `${plateBar.markGap}px`,
		"--deck-arrow-size": `${centre.deckArrow.size}px`,
		"--deck-arrow-travel": `${centre.deckArrow.travel}px`,
		"--deck-arrow-gap": `${air}px`,
		"--stacked-heap-gap": `${centre.stackedGap}px`,
	};
	for (const [token, configured] of Object.entries(expected)) {
		assert.equal(values[token], configured, token);
	}
});
