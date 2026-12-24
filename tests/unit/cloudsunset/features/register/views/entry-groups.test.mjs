import assert from "node:assert/strict";
import test from "node:test";
import {
	renderSectionHead,
	renderQuarters,
	renderSchedules,
	renderSince,
	renderVersions,
	renderYears,
} from "../../../../../../src/cloudsunset/features/register/views/entry-groups.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("an empty quarter stays in the page for a later day with its supplied urgency", () => {
	const doc = builtDocument(
		renderQuarters(
			[
				{
					id: "ends-next",
					label: "March",
					last: "2027-03-31",
					urgency: "mid",
					entries: [],
					count: 0,
					empty: true,
				},
			],
			() => '<ol class="rows"></ol>',
			(key) => key,
		),
	);
	const quarter = doc.getElementById("ends-next");
	assert.equal(quarter.hasAttribute("data-no-time"), true);
	assert.equal(quarter.dataset.soon, "mid");
	assert.equal(quarter.querySelector(".group-count").textContent, "0");
});

test("schedule destinations keep the input order and provenance", () => {
	const doc = builtDocument(
		renderSchedules(
			[
				{ id: "first", address: "/one", name: "First" },
				{ id: "second", address: "/two", name: "Second" },
			],
			{
				renderNamedSource: ({ address, name, ref }) =>
					`<a href="${address}" data-field="${ref}">${name}</a>`,
				renderLabelledWord: (key) => key,
			},
		),
	);
	assert.deepEqual(
		doc
			.querySelectorAll("a")
			.map((link) => [link.getAttribute("href"), link.dataset.field]),
		[
			["/one", "cloudsunset/register.json#schedules[id=first].name"],
			["/two", "cloudsunset/register.json#schedules[id=second].name"],
		],
	);
});

const words = {
	renderLabelledWord: (key) => key,
	renderYearTime: (year) => `<time>${year}</time>`,
};

const rows = (items) =>
	`<ol>${items.map((name) => `<li>${name}</li>`).join("")}</ol>`;

test("the section heading provides the name used by its parent group", () => {
	const heading = builtDocument(
		renderSectionHead({
			renderLabelledWord: words.renderLabelledWord,
			sectionId: "ends",
			titleKey: "Ends",
			meaningKey: "When",
			art: "<svg></svg>",
		}),
	);
	assert.equal(heading.getElementById("ends-title").textContent, "Ends");
});

test("the ended years draw a folded list with the supplied year and count", () => {
	const group = {
		id: "gone-2027",
		year: 2027,
		entries: ["Old"],
		count: 1,
		empty: false,
	};
	const doc = builtDocument(renderYears([group], rows, words));
	const summary = doc.querySelector("#gone-2027 summary");
	assert.deepEqual(
		[
			summary.querySelector("time").textContent,
			summary.querySelector(".group-count").textContent,
		],
		["2027", "1"],
	);
});

test("the close-to-new-customers group without a year shows the unknown date label", () => {
	const group = { id: "since-unknown", year: null, entries: ["Old"], count: 1 };
	const doc = builtDocument(renderSince([group], rows, words));
	assert.equal(
		doc.querySelector("#since-unknown .plate-words").textContent,
		"group.sinceUnknown",
	);
});

test("the version section retains the ended year supplied by its model", () => {
	const doc = builtDocument(
		renderVersions(
			{
				ahead: {
					entries: [],
					range: "",
					urgency: "set",
					count: 0,
					empty: true,
				},
				ended: [
					{
						id: "versions-gone-2027",
						year: 2027,
						entries: ["Version 1"],
						count: 1,
						empty: false,
					},
				],
				undated: { entries: [], count: 0, empty: true },
			},
			rows,
			words,
		),
	);
	assert.equal(
		doc.querySelector("#versions-gone-2027 details li").textContent,
		"Version 1",
	);
});
