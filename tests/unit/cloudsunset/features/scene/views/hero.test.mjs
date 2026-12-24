import assert from "node:assert/strict";
import test from "node:test";
import { renderHero } from "../../../../../../src/cloudsunset/features/scene/views/hero.mjs";
import { builtDocument } from "../../../../../support/built-document.mjs";

test("the scene assembles every slot once in the reading order", () => {
	const order = [];
	const render = (name) => () => {
		order.push(name);
		return "<span>" + name + "</span>";
	};
	const html = renderHero({
		recordedDay: "2027-01-02",
		recordedDayField: "register#checked",
		renderDay: (day, field) =>
			'<time data-field="' + field + '">' + day + "</time>",
		renderLabelledWord: (key, options) => options?.fill?.date ?? key,
		renderWord: (key) => key,
		drawing: (name) => {
			order.push(name);
			return "";
		},
		readLogo: () => "",
		writeBuildProblem: () => {},
		slots: {
			next: render("next"),
			ruler: render("ruler"),
			dial: render("dial"),
			tiles: render("tiles"),
			soon: render("soon"),
		},
	});
	assert.deepEqual(order, [
		"next",
		"cloud",
		"heron",
		"ruler",
		"dial",
		"tiles",
		"soon",
	]);
	assert.equal(
		builtDocument(html)
			.querySelector(".checked time")
			.getAttribute("data-field"),
		"register#checked",
	);
});
