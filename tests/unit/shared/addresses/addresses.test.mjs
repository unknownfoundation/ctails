// Unit tests of buildAddress (src/shared/addresses/addresses.mjs), written from its rule.
//
// The rule, in claims:
//   1. An address is the page's path under the built root, then `?` and the parameters, then `#` and the anchor; a
//      part that is not given is left out with its mark.
//   2. With no base (the site's address is empty) the path is relative to the page the link stands on: the form the
//      sites hold today (`../../cloudsunset/index.html` from `cloudsoup/storage/index.html`,
//      `../cloudsoup/storage/index.html` from `cloudballoon/index.html`, `deck.html` beside `index.html`); a link to the
//      page it stands on names the file.
//   3. With a base, the address is the base and the path, one slash between, whether the base ends in a slash or not.
//   4. A parameter is written `name=value`, in the order given, value percent-encoded; a number is written as it reads.
//   5. The anchor is a data id, written as the DOM id the target element carries, so the link and its target agree.
//   6. The arguments are not changed.
//   7. A refusal is an Error whose message names the argument: a page that is empty, absolute, holds `?`, `#`, `..` or
//      a double slash; a missing `from` where there is no base; a parameter whose name or value cannot be written; an
//      anchor that is not a non-empty string.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	buildAddress,
	buildDomId,
} from "../../../../src/shared/addresses/addresses.mjs";

const PART_PATTERN = /part/;

const PAGE_PATTERN = /page/;

const TEXT_PATTERN = /from/;

const BASE_PATTERN = /base/;

const PARAMETER_PATTERN = /parameter/;

const ANCHOR_PATTERN = /anchor/;

const ID_PATTERN = /id/;

const SOUP_PAGE = "cloudsoup/storage/index.html";

const SUNSET_PAGE = "cloudsunset/index.html";

const BALLOON_PAGE = "cloudballoon/index.html";

const FOREST_PAGE = "cloudforest/index.html";

const FOREST_DECK_PAGE = "cloudforest/deck.html";

const HOST = "https://example.test/";

it("with no base, links to another product use relative routes", () => {
	assert.equal(
		buildAddress({ page: SUNSET_PAGE, from: SOUP_PAGE }),
		"../../cloudsunset/index.html",
	);
	assert.equal(
		buildAddress({ page: SOUP_PAGE, from: BALLOON_PAGE }),
		"../cloudsoup/storage/index.html",
	);
});

it("with no base, a page beside the one the link stands on is its file name", () => {
	assert.equal(
		buildAddress({ page: FOREST_DECK_PAGE, from: FOREST_PAGE }),
		"deck.html",
	);
});

it("with no base, a link to the page it stands on is its file name", () => {
	assert.equal(
		buildAddress({ page: BALLOON_PAGE, from: BALLOON_PAGE }),
		"index.html",
	);
});

it("with no base, a page at the root of the built folder is reached from a page two folders down", () => {
	assert.equal(
		buildAddress({ page: "index.html", from: SOUP_PAGE }),
		"../../index.html",
	);
});

it("a base of null is the same as no base", () => {
	assert.equal(
		buildAddress({ page: SUNSET_PAGE, from: SOUP_PAGE, base: null }),
		"../../cloudsunset/index.html",
	);
});

it("with a base, the address is the base and the page, with one slash between", () => {
	assert.equal(
		buildAddress({ page: SUNSET_PAGE, base: HOST }),
		"https://example.test/cloudsunset/index.html",
	);
	assert.equal(
		buildAddress({ page: SUNSET_PAGE, base: "https://example.test" }),
		"https://example.test/cloudsunset/index.html",
	);
});

it("with a base, the page the link stands on does not change the address", () => {
	assert.equal(
		buildAddress({ page: SUNSET_PAGE, base: HOST, from: SOUP_PAGE }),
		"https://example.test/cloudsunset/index.html",
	);
});

it("parameters follow the path after a question mark, in the order given", () => {
	assert.equal(
		buildAddress({
			page: BALLOON_PAGE,
			from: SOUP_PAGE,
			params: { screen: "home", area: "storage" },
		}),
		"../../cloudballoon/index.html?screen=home&area=storage",
	);
	assert.equal(
		buildAddress({
			page: BALLOON_PAGE,
			from: SOUP_PAGE,
			params: { area: "storage", screen: "home" },
		}),
		"../../cloudballoon/index.html?area=storage&screen=home",
	);
});

it("a parameter value is percent-encoded, so a space, an ampersand and a hash cannot end it", () => {
	assert.equal(
		buildAddress({
			page: SOUP_PAGE,
			from: SOUP_PAGE,
			params: { search: "a b&c#d" },
		}),
		"index.html?search=a%20b%26c%23d",
	);
});

it("a number or an empty string is a value as it reads", () => {
	assert.equal(
		buildAddress({
			page: FOREST_PAGE,
			from: FOREST_PAGE,
			params: { seats: 3, search: "" },
		}),
		"index.html?seats=3&search=",
	);
});

it("no parameters leave no question mark", () => {
	assert.equal(
		buildAddress({ page: SOUP_PAGE, from: SOUP_PAGE, params: {} }),
		"index.html",
	);
});

it("the anchor of a plain id is the id after a hash", () => {
	assert.equal(
		buildAddress({
			page: SOUP_PAGE,
			from: BALLOON_PAGE,
			anchor: "amazon-s3",
		}),
		"../cloudsoup/storage/index.html#amazon-s3",
	);
});

it("the anchor of an id that holds / : and # is the DOM id the element carries", () => {
	const id = "amazon-ebs/gp3:maximum-iops#type-figure";
	const address = buildAddress({ page: SOUP_PAGE, base: HOST, anchor: id });
	assert.equal(
		address,
		"https://example.test/cloudsoup/storage/index.html#amazon-ebs_2f_gp3_3a_maximum-iops_23_type-figure",
	);
	assert.equal(address.split("#")[1], buildDomId(id));
});

it("the anchor of a part is the DOM id of that part", () => {
	assert.equal(
		buildAddress({
			page: SOUP_PAGE,
			from: SOUP_PAGE,
			anchor: "amazon-s3",
			part: "name",
		}),
		"index.html#amazon-s3--name",
	);
});

it("the path, the parameters and the anchor come in that order", () => {
	assert.equal(
		buildAddress({
			page: SUNSET_PAGE,
			from: SOUP_PAGE,
			params: { day: "2027-01-01" },
			anchor: "amazon-simpledb",
		}),
		"../../cloudsunset/index.html?day=2027-01-01#amazon-simpledb",
	);
});

it("the parameters given are not changed", () => {
	const params = { screen: "home" };
	buildAddress({ page: BALLOON_PAGE, from: SOUP_PAGE, params });
	assert.deepEqual(params, { screen: "home" });
});

it("a page that is empty, absolute, or holds ? # .. or a double slash is refused, naming the page", () => {
	for (const page of [
		"",
		"/cloudsoup/index.html",
		"cloudsoup/index.html?search=a",
		"cloudsoup/index.html#a",
		"cloudsoup/../index.html",
		"cloudsoup//index.html",
		"cloudsoup/index.html/",
		undefined,
		7,
	]) {
		assert.throws(
			() => buildAddress({ page, from: SOUP_PAGE }),
			{ message: new RegExp(PAGE_PATTERN) },
			`the page ${JSON.stringify(page)}`,
		);
	}
});

it("with no base, a missing or malformed from is refused, naming from", () => {
	assert.throws(() => buildAddress({ page: SUNSET_PAGE }), {
		message: new RegExp(TEXT_PATTERN),
	});
	assert.throws(() => buildAddress({ page: SUNSET_PAGE, from: "" }), {
		message: new RegExp(TEXT_PATTERN),
	});
	assert.throws(
		() => buildAddress({ page: SUNSET_PAGE, from: "../x/index.html" }),
		{ message: new RegExp(TEXT_PATTERN) },
	);
});

it("a base that is empty or not a string is refused, naming the base", () => {
	assert.throws(() => buildAddress({ page: SUNSET_PAGE, base: "" }), {
		message: new RegExp(BASE_PATTERN),
	});
	assert.throws(() => buildAddress({ page: SUNSET_PAGE, base: 7 }), {
		message: new RegExp(BASE_PATTERN),
	});
});

it("a parameter whose name cannot be written is refused, naming the parameter", () => {
	for (const name of ["", "a=b", "a b", "a&b", "1a"]) {
		assert.throws(
			() =>
				buildAddress({
					page: SOUP_PAGE,
					from: SOUP_PAGE,
					params: { [name]: "x" },
				}),
			{ message: new RegExp(PARAMETER_PATTERN) },
			`the name ${JSON.stringify(name)}`,
		);
	}
});

it("a parameter whose value is not a string or a finite number is refused, naming the parameter", () => {
	for (const value of [null, undefined, true, {}, [], NaN, Infinity]) {
		assert.throws(
			() =>
				buildAddress({
					page: SOUP_PAGE,
					from: SOUP_PAGE,
					params: { search: value },
				}),
			{ message: new RegExp(PARAMETER_PATTERN) },
			`the value ${String(value)}`,
		);
	}
});

it("an anchor that is empty or not a string is refused, naming the anchor", () => {
	assert.throws(
		() => buildAddress({ page: SOUP_PAGE, from: SOUP_PAGE, anchor: "" }),
		{ message: new RegExp(ANCHOR_PATTERN) },
	);
	assert.throws(
		() => buildAddress({ page: SOUP_PAGE, from: SOUP_PAGE, anchor: 7 }),
		{ message: new RegExp(ANCHOR_PATTERN) },
	);
});

it("a part with no anchor is refused, naming the part", () => {
	assert.throws(
		() => buildAddress({ page: SOUP_PAGE, from: SOUP_PAGE, part: "name" }),
		{ message: new RegExp(PART_PATTERN) },
	);
});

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
		assert.throws(() => buildDomId(""), { message: new RegExp(ID_PATTERN) });
		assert.throws(() => buildDomId(undefined), {
			message: new RegExp(ID_PATTERN),
		});
		assert.throws(() => buildDomId(null), { message: new RegExp(ID_PATTERN) });
		assert.throws(() => buildDomId(7), { message: new RegExp(ID_PATTERN) });
	});

	it("a part that is empty, uppercase, spaced or with a double hyphen is refused, naming the part", () => {
		for (const part of ["", "Name", "a b", "a--b", "-a", "a-", "a/b", 7]) {
			assert.throws(
				() => buildDomId("amazon-s3", part),
				{ message: new RegExp(PART_PATTERN) },
				`the part ${JSON.stringify(part)}`,
			);
		}
	});
});
