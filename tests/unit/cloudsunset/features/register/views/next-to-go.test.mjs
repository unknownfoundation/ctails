import assert from "node:assert/strict";
import test from "node:test";
import { renderNextToGo } from "../../../../../../src/cloudsunset/features/register/views/next-to-go.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("the first supplied row is shown and the overflow row and empty line are hidden", () => {
	const entry = {
		id: "old-service",
		ref: "register#old",
		record: { name: "Old Service" },
	};
	const doc = builtDocument(
		renderNextToGo(
			{
				entries: [
					{
						entry,
						end: "2027-01-04",
						daysLeft: 2,
						urgency: "mid",
						visible: true,
					},
					{
						entry: { ...entry, id: "later" },
						end: "2027-01-07",
						daysLeft: 5,
						urgency: "far",
						visible: false,
					},
				],
				visibleCount: 1,
				limit: 1,
				dateWord: "row.ends",
			},
			{
				renderDaysLeft: String,
				renderDay: String,
				renderLabelledWord: (key) => key,
			},
		),
	);
	assert.deepEqual(
		doc.querySelectorAll("li").map(({ hidden }) => hidden),
		[false, true, true],
	);
	assert.equal(
		doc.querySelector(".next-name").getAttribute("href"),
		"#old-service",
	);
});
