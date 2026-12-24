import assert from "node:assert/strict";
import test from "node:test";
import {
	renderSoonKey,
	renderTiles,
} from "../../../../../../src/cloudsunset/features/register/views/period-tiles.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("the tiles show exact counts and keep the press hidden until the page binds it", () => {
	const doc = builtDocument(
		renderTiles({
			columnCount: 2,
			periods: [
				{
					id: "ends-next",
					count: 2,
					label: "April",
					last: "2027-06-30",
					urgency: "mid",
				},
			],
			gone: 3,
			checkedOn: "2027-01-04",
			words: {
				renderDayMonthYear: (day) => day,
				renderRewritableDay: (day) => `<time>${day}</time>`,
				renderLabelledWord: (key, options) => options?.fill?.date ?? key,
			},
		}),
	);
	assert.deepEqual(
		doc.querySelectorAll(".cell-count").map(({ textContent }) => textContent),
		["3", "2"],
	);
	assert.equal(doc.querySelector(".cell-press").hidden, true);
	assert.equal(doc.querySelector(".cell-press").dataset.to, "2027-06-30");
});

test("urgency keys appear near, mid and far in that order", () => {
	const doc = builtDocument(renderSoonKey((key) => key));
	assert.deepEqual(
		doc
			.querySelectorAll("li")
			.map((step) => [step.dataset.soon, step.textContent]),
		[
			["near", "soon.near"],
			["mid", "soon.mid"],
			["far", "soon.far"],
		],
	);
});
