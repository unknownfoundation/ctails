import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readLayoutFixture,
	readLayoutSource,
} from "../../../../support/cloudforest/table-layout-settings-fixture.mjs";

it("refuses a layout layer for an unknown screen class and a missing table class layer", () => {
	const table = readLayoutSource("table.mjs");
	table.screenClasses.unknown = table.screenClasses.phone;
	assert.throws(
		() => readLayoutFixture({ changed: { "table.mjs": table } }),
		/config\/table-layout\/table\.mjs\.screenClasses\.unknown: unknown screen class/,
	);
	delete table.screenClasses.unknown;
	delete table.screenClasses.tablet;
	assert.throws(
		() => readLayoutFixture({ changed: { "table.mjs": table } }),
		/config\/table-layout\/table\.mjs\.screenClasses\.tablet: missing class layer/,
	);
});

it("names the game file when its middle declaration is missing or unknown", () => {
	for (const game of [{}, { middle: "unregistered" }])
		assert.throws(
			() => readLayoutFixture({ changed: { "last-card.mjs": game } }),
			/config\/table-layout\/last-card\.mjs.*middle/,
		);
});

it("names the class when its arrangement is missing or unknown", () => {
	const table = readLayoutSource("table.mjs");
	for (const layer of [{}, { arrangement: "unregistered" }]) {
		table.screenClasses.phone = layer;
		assert.throws(
			() => readLayoutFixture({ changed: { "table.mjs": table } }),
			/config\/table-layout\/table\.mjs\.screenClasses\.phone.*arrangement/,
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
			/config\/table-layout\/collect\.mjs.*reachShare/,
		);
});

it("pairs layouts with the games listed by the site", () => {
	const games = ["last-card", "ladder", "collect", "flash", "new-game"];
	assert.throws(
		() => readLayoutFixture({ games }),
		/config\/table-layout\/new-game\.mjs: missing layout/,
	);
	assert.throws(
		() => readLayoutFixture({ extraFiles: ["new-game.mjs"] }),
		/config\/table-layout\/new-game\.mjs: game not listed/,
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
		/assets\/drawings\/stump\.svg: missing stump-bark ellipse/,
	);
});
