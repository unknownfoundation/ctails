import { it } from "node:test";
import assert from "node:assert/strict";
import { resolveLayoutSettings } from "../../../../src/cloudforest/engine/layout-settings.mjs";
import {
	initializePageSettings,
	TABLE_LAYOUT,
} from "../../../../src/cloudforest/pages/page-settings.mjs";

it("merges nested settings in layer order, replaces lists, and reuses a record after other requests", () => {
	const settings = {
		plate: { width: 20, height: 12, sideWidth: 22 },
		cardSteps: [10, 8, 6],
		screenClasses: {
			wide: { plate: { width: 21, height: 13 }, cardSteps: [9, 7] },
		},
		games: {
			collect: {
				plate: { width: 23, height: 14 },
				cardSteps: [8, 7],
				screenClasses: { wide: { plate: { width: 24 }, cardSteps: [6] } },
			},
		},
	};
	const before = structuredClone(settings);
	const first = resolveLayoutSettings(settings, "wide", "collect");
	const table = resolveLayoutSettings(settings, "wide");
	const other = resolveLayoutSettings(settings, "compact", "collect");
	assert.deepEqual(table.plate, { width: 21, height: 13, sideWidth: 22 });
	assert.deepEqual(table.cardSteps, [9, 7]);
	assert.deepEqual(other.plate, { width: 23, height: 14, sideWidth: 22 });
	assert.deepEqual(other.cardSteps, [8, 7]);
	assert.deepEqual(first.plate, { width: 24, height: 14, sideWidth: 22 });
	assert.deepEqual(first.cardSteps, [6]);
	assert.equal(resolveLayoutSettings(settings, "wide", "collect"), first);
	assert.deepEqual(
		resolveLayoutSettings(structuredClone(settings), "wide", "collect"),
		first,
	);
	assert.deepEqual(settings, before);
});

it("resolves each game on every supported screen class", () => {
	initializePageSettings();
	const widths = {
		"last-card": ["heap", 104],
		ladder: ["heap", 104],
		collect: ["heap", 96],
		flash: ["board", 79],
	};
	const screens = {
		phone: [265, 236, 1, "stacked"],
		tablet: [265, 236, 1, "unfitted"],
		"small-desktop": [184, 216, 1, "placed"],
		desktop: [265, 236, 1.3, "placed"],
	};
	for (const [screenClass, values] of Object.entries(screens))
		for (const [game, [middle, stackedWidth]] of Object.entries(widths)) {
			const settings = resolveLayoutSettings(TABLE_LAYOUT, screenClass, game);
			assert.deepEqual(
				[
					settings.plate.width,
					settings.plate.sideWidth,
					settings.hand.reachShare,
					settings.arrangement,
				],
				values,
			);
			assert.equal(settings.middle, middle);
			assert.equal(
				settings.board?.stackedCardWidth ?? settings.hand.stackedCardWidth,
				stackedWidth,
			);
		}
});
