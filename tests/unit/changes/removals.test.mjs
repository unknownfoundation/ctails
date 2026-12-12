// Unit tests of the list of allowed removals: what leaves the sites, one numbered item a line of a table, and the judging
// of a removed row of the journal by it. Claims, from the rule of the journal ("a row of kind removed names an item of
// the list of allowed removals whose path it takes, or the page marks it red"):
//   2. A text with no such row, or a row whose number repeats, is refused; the list read is in the order of the table.
//   3. A removed row is allowed when the number it names is an item of the list and the item is of all sites or of the
//      row's own (the item's site `Soup` is the site `cloudsoup`); it comes back with the item.
//   4. A removed row that names no item, an item the list lacks, or an item of another site is not allowed, with the
//      reason that says which.
//   5. A row of any other kind is not judged: it needs no item.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	RemovalsError,
	judgeRemoval,
	parseRemovals,
} from "../../../scripts/changes/removals.mjs";

const TABLE = [
	"# What leaves the sites",
	"",
	"Some words that are not a row.",
	"",
	"| № | What goes | Site |",
	"|---|---|---|",
	"| 1 | `repository_url` | all |",
	"| 5 | the three areas the data does not know (`web-and-mobile`, `iot`, `media`) | Soup |",
	"| 3 | the mock-up's `status` and `scope` fields | Sunset |",
	"",
	"A closing paragraph.",
].join("\n");
const ALL_SITES_ITEM = 1;
const SOUP_ITEM = 5;
const SUNSET_ITEM = 3;
const MISSING_ITEM = 99;

const SITES = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
const parse = (text, sites = SITES) => parseRemovals(text, { sites });
const tableOf = (site) =>
	`| № | What goes | Site |\n|---|---|---|\n| 4 | a thing | ${site} |\n`;
const removed = (overrides = {}) => ({
	site: "cloudsoup",
	kind: "removed",
	removal: SOUP_ITEM,
	...overrides,
});

describe("the list of allowed removals", () => {
	it("a table's rows are items of a number, what goes and a site, in the order of the table", () => {
		const items = parse(TABLE);
		assert.deepEqual(
			items.map((item) => item.number),
			[ALL_SITES_ITEM, SOUP_ITEM, SUNSET_ITEM],
		);
		assert.deepEqual(items[0], {
			number: 1,
			what: "`repository_url`",
			site: "all",
		});
		assert.equal(
			items[1].what,
			"the three areas the data does not know (`web-and-mobile`, `iot`, `media`)",
		);
		assert.equal(items[1].site, "cloudsoup");
		assert.equal(items[2].site, "cloudsunset");
	});

	it("a site is written all, a short name (Soup), a name with its Cloud (Cloud Soup) or the folder name, in any case, and is read as the folder name or all", () => {
		for (const written of [
			"all",
			"All",
			"ALL",
			"soup",
			"Soup",
			"Cloud Soup",
			"cloudsoup",
			"CloudSoup",
			"Cloud-Soup",
		]) {
			const [item] = parse(tableOf(written));
			assert.equal(
				item.site,
				written.toLowerCase() === "all" ? "all" : "cloudsoup",
				written,
			);
		}
	});

	it("a site that is none of the forms is refused by its name, with the sites it could be", () => {
		for (const written of ["Soups", "Cloud Soup and Balloon", "every", ""]) {
			assert.throws(() => parse(tableOf(written)), {
				name: "RemovalsError",
				message: new RegExp(`item 4.*"${written}".*cloudsunset`, "s"),
			});
		}
	});

	it("a text with no row of the table is refused", () => {
		assert.throws(() => parse("# What leaves\n\nNothing here.\n"), {
			name: "RemovalsError",
			message: /no item/,
		});
		assert.throws(() => parse(""), {
			name: "RemovalsError",
			message: /no item/,
		});
	});

	it("a number that repeats is refused naming it", () => {
		assert.throws(() => parse(`${TABLE}\n| 5 | a second item five | Soup |`), {
			name: "RemovalsError",
			message: /5.*twice/,
		});
	});

	it("a removed row that names an item of all sites is allowed with the item", () => {
		const judged = judgeRemoval(
			removed({ removal: ALL_SITES_ITEM }),
			parse(TABLE),
		);
		assert.equal(judged.allowed, true);
		assert.equal(judged.item.what, "`repository_url`");
	});

	it("a removed row that names an item of its own site is allowed, the item's Soup being the site cloudsoup", () => {
		assert.equal(judgeRemoval(removed(), parse(TABLE)).allowed, true);
		assert.equal(
			judgeRemoval(
				removed({ site: "cloudsunset", removal: SUNSET_ITEM }),
				parse(TABLE),
			).allowed,
			true,
		);
	});

	it("a removed row that names no item is not allowed, and says it names none", () => {
		const judged = judgeRemoval(removed({ removal: null }), parse(TABLE));
		assert.equal(judged.allowed, false);
		assert.match(judged.reason, /names no item/);
	});

	it("a removed row that names an item the list lacks is not allowed, and says which", () => {
		const judged = judgeRemoval(
			removed({ removal: MISSING_ITEM }),
			parse(TABLE),
		);
		assert.equal(judged.allowed, false);
		assert.match(judged.reason, /99/);
		assert.match(judged.reason, /not on the list/);
	});

	it("a removed row that names an item of another site is not allowed, and says whose it is", () => {
		const judged = judgeRemoval(
			removed({ site: "cloudforest", removal: SOUP_ITEM }),
			parse(TABLE),
		);
		assert.equal(judged.allowed, false);
		assert.match(judged.reason, /cloudsoup/);
	});

	it("a row of the kind added or changed is not judged", () => {
		assert.equal(
			judgeRemoval(
				{ site: "cloudsoup", kind: "added", removal: null },
				parse(TABLE),
			),
			null,
		);
		assert.equal(
			judgeRemoval(
				{ site: "cloudsoup", kind: "changed", removal: null },
				parse(TABLE),
			),
			null,
		);
	});

	it("a RemovalsError is an Error", () => {
		assert.ok(new RemovalsError("x") instanceof Error);
	});
});
