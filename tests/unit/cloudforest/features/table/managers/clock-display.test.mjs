// projects one elapsed reading and duration at a minute boundary.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/clock-display.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { ownerClock } from "../../../../../browser/cloudforest/table/owner-clock.mjs";
import "../../../../../../src/cloudforest/features/table/views/clock-display.mjs";

it("projects one elapsed reading and duration at a minute boundary", () => {
	const receives = [];
	const paint = runForestModules(
		["features/table/managers/clock-display.mjs"],
		"paintTableClock",
		{
			table: {},
			findElement: () => undefined,
			MILLISECONDS_PER_SECOND: 1000,
			SECONDS_PER_MINUTE: 60,
			paintElapsedClocks: (_table, _$, reading, duration) =>
				receives.push([reading, duration]),
		},
		{ skipInitializers: ["features/table/managers/clock-display.mjs"] },
	);
	paint({ activeMs: 59999 });
	paint({ activeMs: 60000 });
	assert.deepEqual(receives, [
		["00:00:59", "PT0H0M59S"],
		["00:01:00", "PT0H1M0S"],
	]);
});

it("OW.10 elapsed game time shows each second in HH:MM:SS", () => {
	const readings = [];
	const context = {
		gameData: { shared: { timer: { signals: [], lastTicks: [] } } },
		table: {},
		findElement: () => ({}),
		MILLISECONDS_PER_SECOND: 1000,
		SECONDS_PER_MINUTE: 60,
	};
	runForestModules(
		[
			"features/table/managers/clock-display.mjs",
			"features/table/views/clock-display.mjs",
		],
		"\npaintElapsed=(_element,reading,duration)=>capture(reading,duration);" +
			"\npaintTableClock({activeMs:751000}); paintTableClock({activeMs:752000});",
		{
			...context,
			capture: (reading, duration) => {
				if (/H/.test(duration)) readings.push(reading);
			},
		},
	);
	// the heading and the pause show the one reading of the game's time
	assert.deepEqual(readings, ["00:12:31", "00:12:31", "00:12:32", "00:12:32"]);
});

it("FW.09 the elapsed clock probe paints the same reading in the table and Pause", () => {
	const { paint, title, pause } = ownerClock();
	paint({ activeMs: 1860000 });
	for (const time of [title, pause])
		assert.deepEqual(
			[time.textContent, time.dateTime],
			["00:31:00", "PT0H31M0S"],
		);
});
