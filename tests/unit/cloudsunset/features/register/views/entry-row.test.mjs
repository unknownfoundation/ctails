import assert from "node:assert/strict";
import test from "node:test";
import { renderEntryRow } from "../../../../../../src/cloudsunset/features/register/views/entry-row.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("a deferred AWS icon, label and card stay on the same row", () => {
	const html = renderEntryRow(
		{ id: "old-service", ref: "register#old", record: {} },
		{
			date: null,
			replacement: { status: "not-recorded" },
			identity: {
				isRename: false,
				name: "Old service",
				nameField: "name",
				end: null,
			},
			soon: null,
			icon: "aws/old.svg",
			deferArtwork: true,
			renderCard: () => "Card body",
		},
		{ renderLabelledWord: (key) => key, iconsAddress: "../icons/" },
	);
	const doc = builtDocument(html);
	assert.deepEqual(
		[
			doc.querySelector("img").getAttribute("src"),
			doc.querySelector("img").getAttribute("loading"),
			doc.querySelector("img").getAttribute("width"),
			doc.querySelector("button").getAttribute("aria-controls"),
			doc.querySelector(".card").textContent,
		],
		["../icons/aws/old.svg", "lazy", "24", "old-service-card", "Card body"],
	);
});

function renderSampleRow({ record, identity, date, replacement, used }) {
	const html = renderEntryRow(
		{ id: "sample", ref: "register#sample", record },
		{ date, replacement, identity, soon: "near", renderCard: () => "" },
		{
			drawing: (_name, { letter }) => `<svg><text>${letter}</text></svg>`,
			resolveServiceInitial: (name) => name[0],
			renderWord: (key, _form, fill) => {
				if (fill) {
					return `${fill.before} ${fill.arrow} ${fill.after}`;
				}
				if (key === "row.arrow") {
					return "→";
				}
				return key;
			},
			renderLabelledWord: (key) => key,
			renderDay: (day) => `<time>${day}</time>`,
			renderDaysLeft: (count) => `<span class="days-left">${count} days</span>`,
			writeUsedWordKey: (key) => used.push(key),
		},
	);
	return builtDocument(html);
}

test("a dated retirement prints the selected date word and countdown", () => {
	const used = [];
	const row = renderSampleRow({
		record: {},
		identity: { name: "Old", nameField: "name", end: "2027-01-04" },
		date: { day: "2027-01-04", key: "row.ends", daysLeft: 2 },
		replacement: { status: "named", name: "Next service" },
		used,
	});
	assert.deepEqual(
		[
			row.querySelector(".date-label").dataset.label,
			row.querySelector(".days-left").textContent,
			used,
		],
		["row.ends", "2 days", ["row.ends"]],
	);
});

test("a rename supplies both authored names to the finder without a retirement countdown", () => {
	const row = renderSampleRow({
		record: { new_name: "New" },
		identity: { isRename: true, name: "Old", nameField: "old_name" },
		date: { day: "2027-01-04", key: "row.renamed", daysLeft: null },
		replacement: { status: "renamed", name: "New" },
		used: [],
	});
	assert.equal(row.getElementById("sample").dataset.name, "old → new");
	assert.equal(row.querySelector(".days-left"), null);
	assert.equal(row.querySelector(".row-move [data-field]").textContent, "New");
});
