// Unit tests of `parseRef` and `follow` (scripts/check/refs.mjs), how a built page names a place in the data. Claims,
// from the form the texts and laws checks document (`<product>/<file>#<path>`, the path by keys, positions and
// `[key=value]` picks):
//   1. A reference splits into its product, the file's name in the product and its path; no path is the whole file.
//   2. A reference with no product before the first slash, or empty, is no reference, with a reason.
//   3. A path is followed by keys and positions; a missing key or an out-of-range position is not found, with a reason.
//   4. `[key=value]` picks the one item of a list whose key holds the value; none, or two, is not found.
//   5. A path that is none of these forms is not found, with a reason.
//   6. A path never reaches an inherited key (`constructor`, `toString`).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRef, follow } from "../../../scripts/check/refs.mjs";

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

describe("parseRef", () => {
	it("splits a reference into its product, the file and the path", () => {
		assert.deepEqual(
			parseRef("cloudsoup/areas/storage.json#services[id=one].title"),
			{
				file: "cloudsoup/areas/storage.json",
				path: "services[id=one].title",
				product: "cloudsoup",
				name: "areas/storage.json",
			},
		);
	});

	it("reads a reference with no path as the whole file", () => {
		assert.equal(parseRef("cloudsoup/index.json").path, "");
	});

	it("accepts a product of one letter and a path that starts the reference after a lone hash", () => {
		assert.equal(parseRef("a/b.json#c").product, "a");
		assert.equal(parseRef("a/b.json#").path, "");
	});

	it("refuses an empty reference, one with no product and one with no file after the product", () => {
		assert.equal(parseRef("").error, "is empty");
		assert.match(parseRef("#name").error, /names no <product>\/<file>/);
		assert.match(
			parseRef("index.json#name").error,
			/names no <product>\/<file>/,
		);
		assert.match(
			parseRef("cloudsoup/#name").error,
			/names no <product>\/<file>/,
		);
	});
});

describe("follow", () => {
	it("follows keys from the top of a value", () => {
		assert.deepEqual(follow(DATA, "site.aws.documentation"), {
			found: true,
			value: "https://docs.example/",
		});
	});

	it("follows a position of a list", () => {
		assert.deepEqual(follow(DATA, "services[0].title"), {
			found: true,
			value: "First",
		});
	});

	it("gives the whole value for no path", () => {
		assert.equal(follow(DATA, "").value, DATA);
	});

	it("does not find a key the value lacks, and says which", () => {
		const result = follow(DATA, "site.aws.glossary");
		assert.equal(result.found, false);
		assert.match(result.why, /holds no key "glossary" after site\.aws/);
	});

	it("does not find a key inside a null, a text or a list", () => {
		for (const value of [null, "text", ["a"]])
			assert.equal(follow({ held: value }, "held.length").found, false);
		assert.equal(follow({ held: "text" }, "held.length").found, false);
	});

	it("does not find a position one past the end of a list, and finds the last one", () => {
		assert.equal(follow(DATA, "services[3]").found, false);
		assert.equal(follow(DATA, "services[2].title").value, "Third");
	});

	it("picks the one item whose key holds the value", () => {
		assert.equal(follow(DATA, "services[id=one].title").value, "First");
	});

	it('picks an item whose value holds a "]" or a "%", written in the reference as %5D and %25', () => {
		const data = {
			renames: [{ old_name: "AWS Example [Classic] 100%", id: "x" }],
		};
		assert.equal(
			follow(data, "renames[old_name=AWS Example [Classic%5D 100%25].id").value,
			"x",
		);
	});

	it("does not find an item no list item holds, and does not guess between two", () => {
		assert.match(
			follow(DATA, "services[id=nine].title").why,
			/holds 0 items with id=nine, not one/,
		);
		assert.match(
			follow(DATA, "services[id=two].title").why,
			/holds 2 items with id=two, not one/,
		);
	});

	it("does not pick from what is no list", () => {
		assert.match(follow(DATA, "site[id=one]").why, /is no list to pick/);
	});

	it("does not find a path of another form", () => {
		assert.match(
			follow(DATA, "services/0").why,
			/is not keys, positions and \[key=value\] picks/,
		);
	});

	it("does not reach a key the value inherits", () => {
		assert.equal(follow(DATA, "constructor").found, false);
		assert.equal(follow(DATA, "site.toString").found, false);
	});

	it("finds an empty list as a value, not as an absence", () => {
		assert.deepEqual(follow(DATA, "empty"), { found: true, value: [] });
	});
});
