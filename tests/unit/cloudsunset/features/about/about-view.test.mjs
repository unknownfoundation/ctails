import assert from "node:assert/strict";
import test from "node:test";
import { renderAbout } from "../../../../../src/cloudsunset/features/about/about-view.mjs";
import { builtDocument } from "../../../../support/built-document.mjs";

function renderSampleAbout(order) {
	return builtDocument(
		renderAbout({
			about: {
				order,
				foot: { makerAddress: "https://example.test/" },
			},
			product: "cloudsunset",
			record: {
				ref: "register#about",
				name: "Cloud Sunset",
				tagline: "Retirements",
				aws: {
					lifecycle_changes: "/lifecycle",
					documentation: "/docs",
					glossary: "/glossary",
				},
			},
			checkedDay: "2027-01-02",
			checkedDayField: "register#day",
			renderDay: (day, field) =>
				'<time data-field="' + field + '">' + day + "</time>",
			renderLabelledWord: (key, { tag = "span", fill } = {}) =>
				"<" + tag + ">" + (fill?.date ?? key) + "</" + tag + ">",
			renderWord: (_key, _count, slots) =>
				slots.first + slots.separator + slots.last,
			renderAboutCredits: () => "Credits",
			renderAwsReference: (href, key) =>
				'<a href="' + href + '">' + key + "</a>",
			renderOutwardLink: (url, text) =>
				'<a href="' + url + '">' + text + "</a>",
		}),
	);
}

test("publishes the supplied checked date and original close affordance", () => {
	const doc = renderSampleAbout(["facts"]);
	assert.equal(
		doc.querySelector("#about").getAttribute("aria-labelledby"),
		"about-heading",
	);
	assert.equal(
		doc.querySelector('time[data-field="register#day"]').textContent,
		"2027-01-02",
	);
	assert.equal(
		doc.querySelector('[data-do="close"]').textContent,
		"common.close",
	);
});

test("the product description marks its authored name and tagline", () => {
	const doc = renderSampleAbout(["what"]);
	assert.deepEqual(
		doc
			.querySelectorAll("[data-part=what] [data-field]")
			.map((part) => [part.dataset.field, part.textContent]),
		[
			["register#about.name", "Cloud Sunset"],
			["register#about.tagline", "Retirements"],
		],
	);
});
