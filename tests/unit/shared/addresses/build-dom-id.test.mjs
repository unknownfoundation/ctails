// Unit tests of buildDomId (src/shared/addresses/addresses.mjs), written from its rule.
//
// The rule, in claims:
//   1. A DOM id made from a data id holds only the letters and figures of ASCII, `-` and `_`: no `/`, `:`, `#`, no
//      space and no `.`, so a selector and an address take it as it stands.
//   2. An id that is already kebab-case (letters, figures, single hyphens) is its own DOM id, so an address such as
//      `#amazon-s3` keeps its form.
//   3. The same data id always gives the same DOM id.
//   4. Two different data ids never give one DOM id; the pairs below collide under the naive forms (`/`, `:` and `#`
//      each turned to `-`; each dropped; `/` turned to `--`; `_` left as it is beside an escape).
//   5. A letter's case is kept: `Welcome` and `welcome` are two ids.
//   6. `--` is the page's separator between an id and a part: a DOM id made from a data id alone never holds `--`, and
//      one made with a part is the id, `--`, the part, so no id of the data ever equals an id with a part.
//   7. A refusal is an Error whose message names the argument: an id that is not a non-empty string, a part that is
//      not lowercase words joined by single hyphens.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDomId } from "../../../../src/shared/addresses/addresses.mjs";

const DOM_ID_ALPHABET = /^[A-Za-z0-9_-]+$/;
// the characters the data's ids hold, and the ones that tempt a naive form, for the exhaustive pass
const ID_SYMBOLS = ["a", "A", "1", "-", "_", "/", ":", "#", "."];
const LONGEST_ID_IN_THE_PASS = 4;

const idsUpTo = (length) => {
	let layer = [""];
	const all = [];
	for (let i = 0; i < length; i++) {
		layer = layer.flatMap((prefix) =>
			ID_SYMBOLS.map((symbol) => prefix + symbol),
		);
		all.push(...layer);
	}
	return all;
};

describe("buildDomId", () => {
	it("an id of the data that holds / : and # gives an id of letters, figures, - and _ alone", () => {
		const made = buildDomId("amazon-ebs/gp3:maximum-iops#type-figure");
		assert.equal(made, "amazon-ebs_2f_gp3_3a_maximum-iops_23_type-figure");
		assert.match(made, DOM_ID_ALPHABET);
	});

	it("an id that is kebab-case is its own DOM id", () => {
		assert.equal(buildDomId("amazon-s3"), "amazon-s3");
		assert.equal(buildDomId("definition-2"), "definition-2");
	});

	it("the same id gives the same DOM id on every call", () => {
		assert.equal(
			buildDomId("amazon-vpc/default-vpc"),
			"amazon-vpc_2f_default-vpc",
		);
		assert.equal(
			buildDomId("amazon-vpc/default-vpc"),
			"amazon-vpc_2f_default-vpc",
		);
	});

	it("an id with a slash and an id with a hyphen in its place give two DOM ids", () => {
		assert.notEqual(
			buildDomId("amazon-sqs/definition-2"),
			buildDomId("amazon-sqs-definition-2"),
		);
	});

	it("an id with a colon and an id with a hash in its place give two DOM ids", () => {
		assert.notEqual(
			buildDomId("amazon-ebs/gp3:maximum-iops"),
			buildDomId("amazon-ebs/gp3#maximum-iops"),
		);
	});

	it("an id with its symbols and the same id without them give two DOM ids", () => {
		assert.notEqual(buildDomId("a/b"), buildDomId("ab"));
		assert.notEqual(
			buildDomId("amazon-ebs/gp3:maximum-iops#type-figure"),
			buildDomId("amazon-ebsgp3maximum-iopstype-figure"),
		);
	});

	it("an id that spells a slash as two hyphens and an id with a slash give two DOM ids", () => {
		assert.notEqual(
			buildDomId("amazon-ebs--gp3"),
			buildDomId("amazon-ebs/gp3"),
		);
	});

	it("an id that spells out an escape and the id it would stand for give two DOM ids", () => {
		assert.notEqual(buildDomId("a_2f_b"), buildDomId("a/b"));
	});

	it("two ids that differ only in the case of a letter give two DOM ids", () => {
		assert.equal(buildDomId("Welcome"), "Welcome");
		assert.notEqual(buildDomId("Welcome"), buildDomId("welcome"));
	});

	it("an id made of every string of up to four of nine tempting characters gives one DOM id each", () => {
		const ids = idsUpTo(LONGEST_ID_IN_THE_PASS);
		const expectedCount = 9 + 81 + 729 + 6561;
		assert.equal(ids.length, expectedCount);
		const owners = new Map();
		for (const id of ids) {
			const made = buildDomId(id);
			assert.match(
				made,
				DOM_ID_ALPHABET,
				`the DOM id of ${JSON.stringify(id)}`,
			);
			assert.ok(
				!made.includes("--"),
				`the DOM id of ${JSON.stringify(id)} holds --`,
			);
			assert.ok(
				!owners.has(made),
				`${JSON.stringify(id)} and ${JSON.stringify(owners.get(made))} both give ${made}`,
			);
			owners.set(made, id);
		}
		assert.equal(owners.size, expectedCount);
	});

	it("a part follows the id after two hyphens", () => {
		assert.equal(buildDomId("amazon-s3", "name"), "amazon-s3--name");
		assert.equal(
			buildDomId("amazon-ebs/gp3", "card"),
			"amazon-ebs_2f_gp3--card",
		);
		assert.equal(
			buildDomId("amazon-s3", "else-panel"),
			"amazon-s3--else-panel",
		);
	});

	it("an id of the data that spells a part out never equals an id made with that part", () => {
		assert.notEqual(
			buildDomId("amazon-ebs--name"),
			buildDomId("amazon-ebs", "name"),
		);
		assert.notEqual(
			buildDomId("amazon-ebs/name"),
			buildDomId("amazon-ebs", "name"),
		);
	});

	it("an id that ends in a hyphen keeps it before a part, so it differs from the id without it", () => {
		assert.equal(buildDomId("amazon-", "name"), "amazon---name");
		assert.notEqual(
			buildDomId("amazon-", "name"),
			buildDomId("amazon", "name"),
		);
	});

	it("a character outside ASCII is written by its code", () => {
		assert.equal(buildDomId("café"), "caf_e9_");
	});

	it("an id that is empty or not a string is refused, naming the id", () => {
		assert.throws(() => buildDomId(""), { message: /id/ });
		assert.throws(() => buildDomId(undefined), { message: /id/ });
		assert.throws(() => buildDomId(null), { message: /id/ });
		assert.throws(() => buildDomId(7), { message: /id/ });
	});

	it("a part that is empty, uppercase, spaced or with a double hyphen is refused, naming the part", () => {
		for (const part of ["", "Name", "a b", "a--b", "-a", "a-", "a/b", 7]) {
			assert.throws(
				() => buildDomId("amazon-s3", part),
				{ message: /part/ },
				`the part ${JSON.stringify(part)}`,
			);
		}
	});
});
