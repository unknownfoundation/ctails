// A field reference must identify one own value, including when a pick can match multiple items.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	parseRecordReference,
	resolveFieldPath,
} from "../../../../shared/records/record-references.mjs";

const NAMES_NO_PRODUCT_FILE_PATTERN = /names no <product>\/<file>/;

const HOLDS_NO_KEY_GLOSSARY_AFTER_SITE_AWS_PATTERN =
	/holds no key "glossary" after site\.aws/;

const HOLDS_0_ITEMS_WITH_ID_NINE_NOT_ONE_PATTERN =
	/holds 0 items with id=nine, not one/;

const HOLDS_2_ITEMS_WITH_ID_TWO_NOT_ONE_PATTERN =
	/holds 2 items with id=two, not one/;

const IS_NO_LIST_TO_PICK_PATTERN = /is no list to pick/;

const IS_NOT_KEYS_POSITIONS_AND_KEY_VALUE_PICKS_PATTERN =
	/is not keys, positions and \[key=value\] picks/;

const DATA = {
	name: "Soup",
	site: { aws: { documentation: "https://docs.example/" } },
	services: [
		{ id: "one", title: "First" },
		{ id: "two", title: "Second" },
		{ id: "two", title: "Third" },
	],
	empty: [],
};

describe("parseRecordReference", () => {
	it("splits a reference into its product, the file and the path", () => {
		assert.deepEqual(
			parseRecordReference(
				"cloudsoup/areas/storage.json#services[id=one].title",
			),
			{
				file: "cloudsoup/areas/storage.json",
				path: "services[id=one].title",
				product: "cloudsoup",
				name: "areas/storage.json",
			},
		);
	});

	it("reads a reference with no path as the whole file", () => {
		assert.equal(parseRecordReference("cloudsoup/index.json").path, "");
	});

	it("accepts a product of one letter and a path that starts the reference after a lone hash", () => {
		assert.equal(parseRecordReference("a/b.json#c").product, "a");
		assert.equal(parseRecordReference("a/b.json#").path, "");
	});

	it("refuses an empty reference, one with no product and one with no file after the product", () => {
		assert.equal(parseRecordReference("").error, "is empty");
		assert.match(
			parseRecordReference("#name").error,
			NAMES_NO_PRODUCT_FILE_PATTERN,
		);
		assert.match(
			parseRecordReference("index.json#name").error,
			NAMES_NO_PRODUCT_FILE_PATTERN,
		);
		assert.match(
			parseRecordReference("cloudsoup/#name").error,
			NAMES_NO_PRODUCT_FILE_PATTERN,
		);
	});
});

describe("follow", () => {
	it("follows keys from the top of a value", () => {
		assert.deepEqual(resolveFieldPath(DATA, "site.aws.documentation"), {
			found: true,
			value: "https://docs.example/",
		});
	});

	it("follows a position of a list", () => {
		assert.deepEqual(resolveFieldPath(DATA, "services[0].title"), {
			found: true,
			value: "First",
		});
	});

	it("gives the whole value for no path", () => {
		assert.equal(resolveFieldPath(DATA, "").value, DATA);
	});

	it("does not find a key the value lacks, and says which", () => {
		const result = resolveFieldPath(DATA, "site.aws.glossary");

		assert.equal(result.found, false);
		assert.match(result.why, HOLDS_NO_KEY_GLOSSARY_AFTER_SITE_AWS_PATTERN);
	});

	it("does not find a key inside a null, a text or a list", () => {
		for (const value of [null, "text", ["a"]])
			assert.equal(
				resolveFieldPath({ held: value }, "held.length").found,
				false,
			);
		assert.equal(
			resolveFieldPath({ held: "text" }, "held.length").found,
			false,
		);
	});

	it("does not find a position one past the end of a list, and finds the last one", () => {
		assert.equal(resolveFieldPath(DATA, "services[3]").found, false);
		assert.equal(resolveFieldPath(DATA, "services[2].title").value, "Third");
	});

	it("picks the one item whose key holds the value", () => {
		assert.equal(
			resolveFieldPath(DATA, "services[id=one].title").value,
			"First",
		);
	});

	it('picks an item whose value holds a "]" or a "%", written in the reference as %5D and %25', () => {
		const data = {
			renames: [{ old_name: "AWS Example [Classic] 100%", id: "x" }],
		};

		assert.equal(
			resolveFieldPath(
				data,
				"renames[old_name=AWS Example [Classic%5D 100%25].id",
			).value,
			"x",
		);
	});

	it("does not find an item no list item holds, and does not guess between two", () => {
		assert.match(
			resolveFieldPath(DATA, "services[id=nine].title").why,
			HOLDS_0_ITEMS_WITH_ID_NINE_NOT_ONE_PATTERN,
		);
		assert.match(
			resolveFieldPath(DATA, "services[id=two].title").why,
			HOLDS_2_ITEMS_WITH_ID_TWO_NOT_ONE_PATTERN,
		);
	});

	it("does not pick from what is no list", () => {
		assert.match(
			resolveFieldPath(DATA, "site[id=one]").why,
			IS_NO_LIST_TO_PICK_PATTERN,
		);
	});

	it("does not find a path of another form", () => {
		assert.match(
			resolveFieldPath(DATA, "services/0").why,
			IS_NOT_KEYS_POSITIONS_AND_KEY_VALUE_PICKS_PATTERN,
		);
	});

	it("does not reach a key the value inherits", () => {
		assert.equal(resolveFieldPath(DATA, "constructor").found, false);
		assert.equal(resolveFieldPath(DATA, "site.toString").found, false);
	});

	it("finds an empty list as a value, not as an absence", () => {
		assert.deepEqual(resolveFieldPath(DATA, "empty"), {
			found: true,
			value: [],
		});
	});
});

it("picks a present string equal to undefined and refuses an absent key", () => {
	assert.deepEqual(resolveFieldPath([{}], "[id=undefined]"), {
		found: false,
		why: "holds 0 items with id=undefined, not one",
	});

	const present = { id: "undefined" };

	assert.deepEqual(resolveFieldPath([{}, present], "[id=undefined]"), {
		found: true,
		value: present,
	});
});
