import assert from "node:assert/strict";
import { it } from "node:test";
import { basename, relative } from "node:path";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { BUILT_EVIDENCE } from "../../../../check/built-evidence/settings.mjs";
import { buildRecordReaderFromEvidence } from "../../../../check/texts/read-records.mjs";
import { buildRecordSourceValues } from "../../../../shared/testing/fixtures/record-source-values.mjs";
import {
	inspectTextMarkings as inspect,
	FIELD,
	buildTreeWithRecords,
} from "../../../../shared/testing/fixtures/text-marking-values.mjs";

const inspectSourceText = (page) =>
	inspect(buildTreeWithRecords(page), { args: ["cloudsoup", "--dry"] });

const openRecords = (
	product,
	records,
	{ readManifest, useForestSettings = false } = {},
) => {
	const member = "data/" + product + "/";
	const files = Object.fromEntries(
		Object.entries(records).map(([name, value]) => [
			member + name + ".json",
			value,
		]),
	);
	for (const schema of [
		"area",
		"cards",
		...Object.keys(records).flatMap((name) => [name, basename(name)]),
	])
		files[member + "schemas/" + schema + ".schema.json"] = {};
	const { context, sources: fixture } = buildRecordSourceValues(files);
	const { root } = context;
	const local = buildSourceFileReader();
	const configuration = (path) => relative(root, path);
	const readFile = (file) =>
		fixture.exists(file) || !useForestSettings
			? fixture.readFile(file)
			: local.readFile(configuration(file), "utf8");
	const sources = {
		readFile,
		read: readFile,
		exists: (file) =>
			fixture.exists(file) ||
			(useForestSettings && local.exists(configuration(file))),
	};
	return buildRecordReaderFromEvidence(product, {
		root,
		sources,
		schemaCache: new Map(),
		evidence: BUILT_EVIDENCE,
		readManifest,
	});
};

const balloonRecords = () => ({
	about: { assets: [{ id: "owl", label: "Illustration" }] },
	catalogue: {
		groups: [{ field: "cloudballoon/quiz.json#group", name: "Group" }],
		labels: [{ field: "cloudballoon/quiz.json#label", name: "Label" }],
		areas: ["storage"],
	},
	"areas/storage": {
		field: "cloudballoon/quiz.json#area",
		name: "Storage",
		questions: [
			{ field: "cloudballoon/quiz.json#question", title: "Which storage?" },
		],
	},
	"cards/services": [
		{
			field: "cloudballoon/services.json#name",
			name: "Example",
			reportField: "cloudballoon/services.json#report",
			reportName: "Example service",
		},
	],
});

it("resolves quiz area, report name, bundled assets and nested question fields", () => {
	const read = openRecords("cloudballoon", balloonRecords());
	for (const [field, value] of [
		["cloudballoon/quiz.json#area", "Storage"],
		["cloudballoon/quiz.json#group", "Group"],
		["cloudballoon/quiz.json#label.name", "Label"],
		["cloudballoon/quiz.json#question.title", "Which storage?"],
		["cloudballoon/services.json#report", "Example service"],
		["cloudballoon/index.json#bundled_assets[id=owl].label", "Illustration"],
	])
		assert.deepEqual(read(field), { found: true, value });
	assert.deepEqual(read("cloudballoon/quiz.json#missing"), {
		found: false,
		why: "no page record for cloudballoon/quiz.json#missing",
	});
});

it("refuses conflicting and missing field references while indexing quiz records", () => {
	const files = balloonRecords();
	const field = files.catalogue.groups[0].field;
	files.catalogue.groups.push({ field, name: "Another group" });
	assert.throws(() => openRecords("cloudballoon", files)(field), {
		message: "cloudballoon: conflicting records for " + field,
	});
	files.catalogue.groups[1] = { name: "Missing reference" };
	assert.throws(() => openRecords("cloudballoon", files)(field), {
		message: "cloudballoon: missing reference in page record",
	});
});

it("reads the package version from the selected root once", () => {
	const paths = [];
	const read = openRecords(
		"cloudballoon",
		{},
		{
			readManifest: (path) => {
				paths.push(path);
				return '{"version":"6.2.0"}';
			},
		},
	);
	assert.deepEqual(read("package.json#version"), {
		found: true,
		value: "6.2.0",
	});
	assert.deepEqual(read("package.json#version"), {
		found: true,
		value: "6.2.0",
	});
	assert.deepEqual(paths, ["/check-values/package.json"]);
});

it("refuses a reference-book condition with no associated text field", () => {
	const read = openRecords("cloudsoup", {
		index: {
			site: {
				note: {
					condition: "Applies to the example",
					text: { ref: "cloudsoup/index.json#note" },
				},
			},
			areas: [],
		},
	});
	assert.throws(() => read("cloudsoup/index.json#note"), {
		message: "Cloud Soup condition has no referenced value",
	});
});

it("reads the Sunset date, schedule, rename and note from their own field addresses", () => {
	const read = openRecords("cloudsunset", {
		"about/site": {
			ref: "cloudsunset/index.json#site",
			assets: [],
			title: "Sunset",
		},
		"register/index": {
			checkedField: "cloudsunset/register.json#checked_on",
			checkedOn: "2026-10-19",
		},
		"register/schedules": ["Example"],
		"register/entries": [],
		"register/versions": [],
		"register/renames": [
			{
				ref: "cloudsunset/register.json#old",
				record: { name: "Before" },
				oldNameNowNames: {
					field: "cloudsunset/register.json#rename",
					name: "After",
				},
				note: {
					source: { field: "cloudsunset/register.json#note" },
					text: "A change",
				},
			},
		],
	});
	for (const [field, value] of [
		["site.title", "Sunset"],
		["checked_on", "2026-10-19"],
		["schedules[0]", "Example"],
		["old.name", "Before"],
		["rename", "After"],
		["note", "A change"],
	]) {
		const file = field === "site.title" ? "index" : "register";
		assert.deepEqual(read(`cloudsunset/${file}.json#${field}`), {
			found: true,
			value,
		});
	}
});

it("resolves the Forest deck counts, player names and cards using synthetic records", () => {
	const rankBands = "rank_bands";
	const offered = "is_offered";
	const read = openRecords(
		"cloudforest",
		{
			"about/credits": { assets: [] },
			"rules/book": {
				fingerprint: "example",
				[rankBands]: [],
				games: [
					{ game: "last-card", [offered]: true },
					{ game: "ladder", [offered]: true },
					{ game: "collect", [offered]: true },
					{ game: "flash-cards", [offered]: true },
				],
			},
			"setup/names": [{ name: "Pip", sourceIndex: 0 }],
			"setup/asks": ["Choose"],
			"deck/cards": [{ id: "card", area: "storage" }],
			"deck/areas": [{ id: "storage", name: "Storage" }],
			"deck/pages": [
				{
					id: "card",
					service: { id: "service", name: "Example", short_name: "Short" },
					quote: { id: "first", text: "Shown" },
				},
			],
		},
		{ useForestSettings: true },
	);
	for (const [field, value] of [
		["cloudforest/names.json#names[0]", "Pip"],
		["cloudforest/deck.json#card_count", 1],
		["cloudforest/deck.json#cards[id=card].service.name", "Example"],
		["cloudsoup/index.json#areas[id=storage].name", "Storage"],
		[
			"cloudsoup/areas/storage.json#services[id=service].quotes[id=first].text",
			"Shown",
		],
	])
		assert.deepEqual(read(field), { found: true, value });
});

it("finds, through the site field records, a text that is not the field’s", () => {
	const pageText = `<html><body><p data-field="${FIELD}">Two is a queue</p></body></html>`;
	const result = inspectSourceText(pageText);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes('shows "Two is a queue", which differs from its field') &&
				line.includes(FIELD),
		),
	);
});

it("finds, through the site’s own words, a word shown in another text than its key names", () => {
	const pageText =
		'<html><body><h1 data-label="a.b">Costs nothing</h1></body></html>';
	const result = inspectSourceText(pageText);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some((line) =>
			line.includes('shows "Costs nothing" for the word a.b, which is "Title"'),
		),
	);
});

it("takes a word from the family where the site’s file of the same name lacks the key, and a key’s number as a position in a list", () => {
	const pageText =
		'<html><body><h1 data-label="a.b">Title</h1><p data-label="a.c">Family</p><p data-label="a.lines.1">Second</p><i class="sep">·</i></body></html>';
	const crossProductWords = {
		"src/shared/locales/a.json": { c: "Family", lines: ["First", "Second"] },
	};
	const result = inspect(
		buildTreeWithRecords(pageText, undefined, crossProductWords),
		{ args: ["cloudsoup", "--dry"] },
	);

	assert.equal(result.code, 0, result.lines.join("\n"));
});
