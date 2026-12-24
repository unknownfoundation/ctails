import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readLayoutFixture,
	readLayoutSource,
} from "../../../../fixtures/cloudforest/table-layout-settings-fixture.mjs";

const CONFIG_TABLE_LAYOUT_LAST_PATTERN =
	/config\/table-layout\/last-card\.mjs.*middle/;

const ASSETS_DRAWINGS_STUMP_SVG_PATTERN =
	/assets\/drawings\/stump\.svg: missing stump-bark ellipse/;

const CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_PATTERN =
	/config\/table-layout\/table\.mjs\.screenClasses\.unknown: unknown screen class/;

const CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_EXPRESSION =
	/config\/table-layout\/table\.mjs\.screenClasses\.tablet: missing class layer/;

const CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_TEXT_PATTERN =
	/config\/table-layout\/table\.mjs\.screenClasses\.phone.*arrangement/;

const CONFIG_TABLE_LAYOUT_COLLECT_PATTERN =
	/config\/table-layout\/collect\.mjs.*reachShare/;

const CONFIG_TABLE_LAYOUT_NEW_PATTERN =
	/config\/table-layout\/new-game\.mjs: missing layout/;

const CONFIG_TABLE_LAYOUT_NEW_EXPRESSION =
	/config\/table-layout\/new-game\.mjs: game not listed/;

it("refuses a layout layer for an unknown screen class and a missing table class layer", () => {
	const table = readLayoutSource("table.mjs");
	table.screenClasses.unknown = table.screenClasses.phone;
	assert.throws(
		() => readLayoutFixture({ changed: { "table.mjs": table } }),
		new RegExp(CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_PATTERN),
	);
	Reflect.deleteProperty(table.screenClasses, "unknown");
	Reflect.deleteProperty(table.screenClasses, "tablet");
	assert.throws(
		() => readLayoutFixture({ changed: { "table.mjs": table } }),
		new RegExp(CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_EXPRESSION),
	);
});

it("names the game file when its middle declaration is missing or unknown", () => {
	for (const game of [{}, { middle: "unregistered" }])
		assert.throws(
			() => readLayoutFixture({ changed: { "last-card.mjs": game } }),
			new RegExp(CONFIG_TABLE_LAYOUT_LAST_PATTERN),
		);
});

it("names the class when its arrangement is missing or unknown", () => {
	const table = readLayoutSource("table.mjs");
	for (const layer of [{}, { arrangement: "unregistered" }]) {
		table.screenClasses.phone = layer;
		assert.throws(
			() => readLayoutFixture({ changed: { "table.mjs": table } }),
			new RegExp(CONFIG_TABLE_LAYOUT_SCREEN_CLASSES_TEXT_PATTERN),
		);
	}
});

it("keeps the reach shared across games on each screen class", () => {
	for (const override of [
		{ hand: { reachShare: 1.2 } },
		{ screenClasses: { desktop: { hand: { reachShare: 1.2 } } } },
	])
		assert.throws(
			() =>
				readLayoutFixture({
					changed: { "collect.mjs": { middle: "heap", ...override } },
				}),
			new RegExp(CONFIG_TABLE_LAYOUT_COLLECT_PATTERN),
		);
});

it("pairs layouts with the games listed by the site", () => {
	const games = ["last-card", "ladder", "collect", "flash", "new-game"];
	assert.throws(
		() => readLayoutFixture({ games }),
		new RegExp(CONFIG_TABLE_LAYOUT_NEW_PATTERN),
	);
	assert.throws(
		() => readLayoutFixture({ extraFiles: ["new-game.mjs"] }),
		new RegExp(CONFIG_TABLE_LAYOUT_NEW_EXPRESSION),
	);
	assert.deepEqual(
		readLayoutFixture({
			games,
			extraFiles: ["new-game.mjs"],
			changed: { "new-game.mjs": { middle: "heap" } },
		}).games["new-game"],
		{ middle: "heap" },
	);
});

it("derives the agreed surface from the real drawing and refuses a drawing without its bark", () => {
	assert.deepEqual(readLayoutFixture().surface, {
		centreX: 0.5,
		centreY: 0.525,
		radiusX: 0.456667,
		radiusY: 0.465,
	});
	const drawing =
		'<svg viewBox="0 0 1200 800"><ellipse class="stump-wood" cx="600" cy="420" rx="548" ry="372"/></svg>';
	assert.throws(
		() => readLayoutFixture({ drawing }),
		new RegExp(ASSETS_DRAWINGS_STUMP_SVG_PATTERN),
	);
});
