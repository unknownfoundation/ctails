// The first paint and subsequent resizes share the same screen class.
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkRecord } from "../../../../../src/shared/build/schema.mjs";
import { runInNewContext } from "node:vm";
import {
	findScreenClass,
	findPhoneDialogClass,
} from "../../../../../src/cloudforest/features/layout/screen-class.mjs";
import { renderTableDocumentHead as tableHead } from "../../../../../src/cloudforest/build/templates/document-head.mjs";

const SCRIPT_PATTERN = /<script>([\s\S]*?)<\/script>/;

startPageInputs();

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
			[1000, "small-desktop"],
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

it("names a dialog narrow only below the narrow width, never at it", () => {
	const narrowBelow = 600;
	assert.equal(
		findPhoneDialogClass(narrowBelow - 1, { narrowBelow }),
		"narrow",
	);
	assert.equal(findPhoneDialogClass(narrowBelow, { narrowBelow }), null);
	assert.equal(findPhoneDialogClass(narrowBelow + 1, { narrowBelow }), null);
});
