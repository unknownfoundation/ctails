import assert from "node:assert/strict";
import test from "node:test";
import { renderDateDial } from "../../../../../../src/cloudsunset/features/register/views/date-dial.mjs";
import { builtDocument } from "../../../../../support/built-document.mjs";

test("the dial draws its supplied index, span, accessible text and one date", () => {
	const doc = builtDocument(
		renderDateDial(
			{
				index: 4,
				span: 8,
				dayText: "5 Jan 2027",
				date: () => '<time datetime="2027-01-05">5 Jan</time>',
			},
			{
				renderLabelledWord: (key, { attrs = "" } = {}) =>
					"<span" + attrs + ">" + key + "</span>",
				renderWord: (_key, _count, { date }) => "Back to " + date,
			},
		),
	);
	const input = doc.getElementById("when");
	assert.deepEqual(
		[
			input.getAttribute("value"),
			input.getAttribute("max"),
			input.getAttribute("aria-valuetext"),
		],
		["4", "8", "5 Jan 2027"],
	);
	assert.equal(
		doc.getElementById("back").getAttribute("aria-label"),
		"Back to 5 Jan 2027",
	);
	assert.equal(doc.querySelectorAll("time").length, 1);
});
