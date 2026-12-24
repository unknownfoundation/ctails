// The first paint and subsequent resizes share the same screen class.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { renderTableDocumentHead as tableHead } from "../../../../../src/cloudforest/build/templates/document-head.mjs";
import { findScreenClass } from "../../../../../src/cloudforest/features/layout/screen-class.mjs";
import { checkRecord } from "../../../../../src/shared/build/schema.mjs";
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const SCRIPT_PATTERN = /<script>([\s\S]*?)<\/script>/;

const REM_PATTERN = /([\d.]+)rem/;

readPageInputs();

it("sets the class before styles on the table, and updates it across every boundary", () => {
	for (const head of [tableHead()]) {
		const script = head
			.split('<link rel="stylesheet"')[0]
			.match(SCRIPT_PATTERN)?.[1];
		assert.ok(script);
		const dataset = {},
			listeners = {};
		const context = {
			document: { documentElement: { dataset } },
			innerWidth: 1440,
			matchMedia: (query) => ({
				matches: context.innerWidth >= Number(query.match(REM_PATTERN)[1]) * 16,
			}),
			addEventListener: (name, fn) => {
				const assignedValue = fn;
				listeners[name] = assignedValue;
				return assignedValue;
			},
		};
		runInNewContext(script, context);
		assert.equal(dataset.screenClass, "desktop");
		for (const [width, expected] of [
			[1100, "small-desktop"],
			[1200, "desktop"],
			[1199, "small-desktop"],
			[1024, "small-desktop"],
			[1023, "tablet"],
			[1010, "tablet"],
			[1000, "tablet"],
			[999, "tablet"],
			[768, "tablet"],
			[767, "phone"],
			[360, "phone"],
		]) {
			context.innerWidth = width;
			listeners.resize();
			assert.equal(dataset.screenClass, expected, String(width));
		}
	}
});

it("accepts the ordered screen classes and refuses a missing or misplaced class at build time", () => {
	const read = (file) =>
		readSourceRecord(
			readFileSync(resolveSourceUrl(`src/cloudforest/config/${file}`), "utf8"),
		);
	const schema = read("screen-classes.schema.json"),
		classes = read("screen-classes.mjs");
	assert.deepEqual(checkRecord(schema, classes), []);
	for (const invalid of [
		classes.slice(0, -1),
		classes.toReversed(),
		[...classes, { name: "desktop" }],
		classes.map((c) => (c.name === "desktop" ? { ...c, below: 1600 } : c)),
	])
		assert.ok(checkRecord(schema, invalid).length);
});

it("keeps the first paint and resize aligned with CSS at a larger default font size", () => {
	const script = tableHead()
		.split('<link rel="stylesheet"')[0]
		.match(SCRIPT_PATTERN)?.[1];
	assert.ok(script);
	const dataset = {};
	const listeners = new Map();
	const initialFontPx = 20;
	const context = {
		document: { documentElement: { dataset } },
		innerWidth: 1024,
		matchMedia: (query) => ({
			matches:
				context.innerWidth >=
				Number(query.match(REM_PATTERN)[1]) * initialFontPx,
		}),
		addEventListener: (name, listener) => listeners.set(name, listener),
	};
	runInNewContext(script, context);
	assert.equal(dataset.screenClass, "tablet");
	for (const [width, expected] of [
		[959, "phone"],
		[960, "tablet"],
		[1279, "tablet"],
		[1280, "desktop"],
	]) {
		context.innerWidth = width;
		listeners.get("resize")();
		assert.equal(dataset.screenClass, expected, String(width));
	}
});

it("chooses the narrowest matching named bound even when the desktop comes first", () => {
	const classes = {
		desktop: { name: "desktop" },
		tablet: { name: "tablet", below: 1000 },
		phone: { name: "phone", below: 768 },
		"small-desktop": { name: "small-desktop", below: 1200 },
	};
	for (const [width, name] of [
		[360, "phone"],
		[768, "tablet"],
		[1024, "small-desktop"],
		[1440, "desktop"],
	]) {
		assert.equal(findScreenClass(width, classes), name);
	}
});
