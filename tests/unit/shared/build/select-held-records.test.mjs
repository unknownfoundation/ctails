import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import {
	checkRecordLists,
	selectHeldFile,
	selectHeldLists,
	selectHeldRecords,
} from "../../../../src/shared/build/select-held-records.mjs";
import {
	buildLeftOutReport,
	formatLeftOutBlock,
	LEFT_OUT_REPORT_FILE,
	listLeftOutIds,
	readLeftOutReport,
	writeLeftOutReport,
} from "../../../../src/shared/build/left-out-report.mjs";

const SIZE_STRING_SCHEMA_SAYS_PATTERN = /size: must be number/;

const THINGS_JSON_PATTERN = /things\.json/;

const FAMILY_JSON_PATTERN = /family\.json/;

const schema = {
	type: "array",
	items: {
		type: "object",
		required: ["id", "size"],
		properties: {
			id: { type: "string" },
			size: { type: "number" },
			parent: { type: "string" },
		},
		additionalProperties: false,
	},
};

const filter = (value, options = {}) =>
	selectHeldRecords({
		file: "things.json",
		schema,
		value,
		identify: (record) => record.id,
		references: (record) => (record.parent ? [record.parent] : []),
		...options,
	});

it("leaves out a record that lacks a required field and keeps the rest", () => {
	const report = { leftOut: [] };
	const { kept, leftOut } = filter(
		[{ id: "whole", size: 1 }, { id: "partial" }],
		{ report },
	);
	assert.deepEqual(kept, [{ id: "whole", size: 1 }]);
	assert.deepEqual(leftOut, [
		{
			id: "partial",
			reason: `must have required property 'size' ({"missingProperty":"size"})`,
		},
	]);
	assert.deepEqual(report.leftOut, [
		{
			file: "things.json",
			id: "partial",
			error: `must have required property 'size' ({"missingProperty":"size"})`,
		},
	]);
});

it("refuses a corrupt report and preserves its bytes on a write", (test) => {
	const root = buildTestScratch("left-out-invalid-");
	test.after(() => rmSync(root, { recursive: true, force: true }));
	buildLeftOutReport("corrupt-site");
	writeLeftOutReport("corrupt-site", root);
	const path = join(root, LEFT_OUT_REPORT_FILE);
	const brokenReport = '{"earlier-site":';
	writeFileSync(path, brokenReport);
	assert.throws(() => readLeftOutReport(root), {
		message: new RegExp(LEFT_OUT_REPORT_FILE),
	});
	assert.throws(() => writeLeftOutReport("corrupt-site", root));
	assert.equal(readFileSync(path, "utf8"), brokenReport);
});

it("leaves out a record whose field has the wrong type and names the field", () => {
	const { kept, leftOut } = filter([{ id: "typed", size: "large" }]);
	assert.deepEqual(kept, []);
	assert.equal(leftOut.length, 1);
	assert.match(leftOut[0].reason, SIZE_STRING_SCHEMA_SAYS_PATTERN);
});

it("leaves out a record that refers to one that failed, and every record that refers to that one, and keeps an unrelated record", () => {
	const report = { leftOut: [] };
	const { kept, leftOut } = filter(
		[
			{ id: "root" },
			{ id: "child", size: 1, parent: "root" },
			{ id: "grandchild", size: 1, parent: "child" },
			{ id: "separate", size: 1 },
		],
		{ report },
	);
	assert.deepEqual(
		kept.map(({ id }) => id),
		["separate"],
	);
	assert.deepEqual(
		leftOut.map(({ id }) => id),
		["root", "child", "grandchild"],
	);
	assert.deepEqual(
		report.leftOut.map(({ id, followed }) => [id, followed]),
		[
			["root", undefined],
			["child", ["root"]],
			["grandchild", ["child"]],
		],
	);
});

it("leaves out a record that refers to nothing any record holds, unless the identity holds outside the list", () => {
	const records = [{ id: "dangling", size: 1, parent: "elsewhere" }];
	assert.deepEqual(filter(records).kept, []);
	assert.deepEqual(filter(records, { knownIds: ["elsewhere"] }).kept, records);
});

it("reads a record list that stands inside the file", () => {
	const { kept, leftOut } = filter(
		{ list: [{ id: "a", size: 1 }, { id: "b" }] },
		{
			listPath: "list",
			schema: {
				type: "object",
				required: ["list"],
				properties: { list: schema },
				additionalProperties: false,
			},
		},
	);
	assert.deepEqual(kept, [{ id: "a", size: 1 }]);
	assert.deepEqual(
		leftOut.map(({ id }) => id),
		["b"],
	);
});

it("still refuses a fault that belongs to the whole file", () => {
	assert.throws(
		() => filter({ not: "a list" }),
		new RegExp(THINGS_JSON_PATTERN),
	);
});

it("reports nothing when every record holds", () => {
	const report = { leftOut: [] };
	filter([{ id: "a", size: 1 }], { report });
	assert.deepEqual(report.leftOut, []);
});

const listsSchema = {
	type: "object",
	required: ["parents", "children"],
	properties: { parents: schema, children: schema },
	additionalProperties: false,
};

it("routes each finding of a file to the list whose record it names", () => {
	const [parents, children] = checkRecordLists({
		file: "family.json",
		schema: listsSchema,
		value: {
			parents: [{ id: "p", size: 1 }, { id: "q" }],
			children: [{ id: "c" }, { id: "d", size: 2 }],
		},
		listPaths: ["parents", "children"],
	});
	assert.deepEqual([...parents.failures.keys()], [1]);
	assert.deepEqual([...children.failures.keys()], [0]);
	assert.equal(parents.label, "family.json.parents");
});

it("leaves out, across the lists of several files, every record that refers to one left out", () => {
	const [parents, children, grandchildren] = selectHeldLists([
		{
			label: "parents.json",
			records: [{ id: "p" }, { id: "q" }],
			failures: new Map([[1, "lacks size"]]),
			identify: (record) => record.id,
		},
		{
			label: "children.json",
			records: [
				{ id: "c", of: "q" },
				{ id: "d", of: "p" },
			],
			failures: new Map(),
			identify: (record) => record.id,
			references: (record) => [record.of],
		},
		{
			label: "grandchildren.json",
			records: [{ id: "g", of: "c" }],
			failures: new Map(),
			identify: (record) => record.id,
			references: (record) => [record.of],
		},
	]);
	assert.deepEqual(parents.kept, [{ id: "p" }]);
	assert.deepEqual(
		children.kept.map(({ id }) => id),
		["d"],
	);
	assert.deepEqual(grandchildren.kept, []);
});

it("leaves out a broken credit and every record that refers to it, without stopping, and keeps the rest of the file", () => {
	const report = { leftOut: [] };
	const held = selectHeldFile({
		file: "about.json",
		schema: listsSchema,
		value: {
			parents: [{ id: "icons", size: 1 }, { id: "fonts" }],
			children: [{ id: "c", size: 2 }],
		},
		lists: {
			parents: (record) => record.id,
			children: (record) => record.id,
		},
		report,
	});
	assert.deepEqual(held, {
		parents: [{ id: "icons", size: 1 }],
		children: [{ id: "c", size: 2 }],
	});
	assert.deepEqual(
		report.leftOut.map(({ file, id }) => [file, id]),
		[["about.json.parents", "fonts"]],
	);
	assert.throws(
		() =>
			selectHeldFile({
				file: "family.json",
				schema: listsSchema,
				value: { parents: [] },
				lists: {},
			}),
		new RegExp(FAMILY_JSON_PATTERN),
	);
});

it("writes each site's report into one file and prints one block from it, or one line when nothing is left out", (test) => {
	const root = buildTestScratch("left-out-report-");
	test.after(() => rmSync(root, { recursive: true, force: true }));
	mkdirSync(root, { recursive: true });
	const soup = buildLeftOutReport("soup-site");
	soup.leftOut.push(
		{ file: "cards/a.json", id: "one", error: 'lacks "name"' },
		{ file: "cards/a.json", id: "two", followed: ["one"] },
	);
	buildLeftOutReport("clean-site");
	writeLeftOutReport("soup-site", root);
	writeLeftOutReport("clean-site", root);
	const report = JSON.parse(
		readFileSync(join(root, LEFT_OUT_REPORT_FILE), "utf8"),
	);
	assert.deepEqual(report["soup-site"], {
		leftOutCount: 2,
		files: {
			"cards/a.json": [
				{ id: "one", error: 'lacks "name"' },
				{ id: "two", followed: ["one"] },
			],
		},
	});
	assert.deepEqual(report["clean-site"], { leftOutCount: 0, files: {} });
	assert.deepEqual(formatLeftOutBlock(["soup-site", "clean-site"], root), [
		"build: soup-site: 2 records left out",
		'build:   soup-site cards/a.json one: lacks "name"',
		"build:   soup-site cards/a.json two: follows one",
		`build: report ${LEFT_OUT_REPORT_FILE}`,
	]);
	assert.deepEqual(formatLeftOutBlock(["clean-site"], root), [
		"build: left out 0",
	]);
	assert.deepEqual(
		[...listLeftOutIds("soup-site", "cards/a.json", root)],
		["one", "two"],
	);
});
