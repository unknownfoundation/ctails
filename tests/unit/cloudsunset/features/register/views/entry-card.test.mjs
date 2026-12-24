import assert from "node:assert/strict";
import test from "node:test";
import { renderEntryCardView } from "../../../../../../src/cloudsunset/features/register/views/entry-card.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const ESCAPED_SUMMARY_PATTERN = /A &amp; B/;

const words = {
	readRawWord: (key) => key,
	renderNamedSource: ({ address, label }) =>
		`<a href="${address}">${label}</a>`,
	renderLabelledWord: (key, { tag = "span", attrs = "", fill } = {}) =>
		`<${tag}${attrs}>${fill?.date ?? key}</${tag}>`,
	renderDay: (day, field) => `<time data-field="${field}">${day}</time>`,
	renderDayMonthYear: (day) => day,
};

test("an announcement read-on date stays under the marked source chip", () => {
	const html = renderEntryCardView({
		registerEntry: {
			ref: "register#sample",
			kind: "entry",
			record: { summary: null },
		},
		state: "end-date-set",
		details: {
			facts: [],
			days: [],
			date: null,
			citations: {
				name: "Old service",
				ref: "register#name",
				isBasedOnAnnouncement: true,
				citations: [
					{
						address: "https://example.test/",
						label: "source.awsAnnouncement",
						readOn: "2027-01-04",
					},
				],
			},
			replacement: { replacement: "not-recorded", destination: "" },
		},
		words,
	});
	const doc = builtDocument(html);
	assert.equal(
		doc.querySelector(".source-links li a").textContent,
		"source.awsAnnouncement",
	);
	assert.equal(
		doc.querySelector(".source-links li time").getAttribute("data-field"),
		"register#sample.announcement_read_on",
	);
});

const renderSampleCard = (item, details = {}) => {
	return builtDocument(
		renderEntryCardView({
			registerEntry: {
				ref: "register#sample",
				kind: "entry",
				record: { summary: null },
				...item,
			},
			state: "end-date-set",
			details: {
				facts: [],
				days: [],
				date: null,
				citations: {
					name: "Sample",
					ref: "register#sample.name",
					citations: [],
				},
				replacement: { replacement: "not-recorded" },
				...details,
			},
			words,
		}),
	);
};

test("prints the supplied retirement summary with its linked field", () => {
	const card = renderSampleCard({ record: { summary: "A & B" } });
	const summary = card.querySelector(".card-what");
	assert.match(summary.outerHTML, ESCAPED_SUMMARY_PATTERN);
	assert.deepEqual(
		[summary.textContent, summary.dataset.field],
		["A & B", "register#sample.summary"],
	);
});

test("draws the given card fact with its closed word set", () => {
	const card = renderSampleCard(
		{},
		{
			facts: [
				{ key: "scope.service", set: "scope", value: "service", isScope: true },
			],
		},
	);
	assert.equal(
		card.querySelector(".card-facts .scope-tag").dataset.closedValue,
		"service",
	);
});

test("draws the supplied additional day and its source field under the card", () => {
	const card = renderSampleCard(
		{},
		{
			days: [{ key: "row.announced", day: "2027-01-03", field: "announced" }],
		},
	);
	assert.equal(
		card.querySelector(".card-days time").getAttribute("data-field"),
		"register#sample.announced",
	);
});

test("prints a supplied note with its own source field", () => {
	const card = renderSampleCard({
		note: { text: "Read this", source: { field: "register#note" } },
	});
	assert.equal(card.querySelector(".card-note").dataset.field, "register#note");
});
