import assert from "node:assert/strict";
import test from "node:test";
import { renderTimeRuler } from "../../../../../../src/cloudsunset/features/register/views/time-ruler.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("shows the supplied tick positions and labels only the year tick", () => {
	const doc = builtDocument(
		renderTimeRuler(
			{
				startMonth: "2026-11",
				endMonth: "2027-03",
				ticks: [
					{ year: 2027, position: "0.5" },
					{ year: null, position: "0.8" },
				],
			},
			(value) => value,
		),
	);
	assert.deepEqual(
		doc
			.querySelectorAll(".ruler-end")
			.map((time) => time.getAttribute("datetime")),
		["2026-11", "2027-03"],
	);
	assert.deepEqual(
		doc
			.querySelectorAll(".tick")
			.map((tick) => [tick.getAttribute("style"), tick.textContent]),
		[
			["--tick-position:0.5", "2027"],
			["--tick-position:0.8", ""],
		],
	);
});
