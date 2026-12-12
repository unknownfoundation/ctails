// Unit tests of the page of the journal: `renderPage({ rows, removals })` writes one page, a text, from the rows. Claims, from
// the rule of the journal ("one page: first every row by kind, added, removed, changed; then a filter by site; each row
// with its pair of frames; a removed row names an item of the allowed list, or the page marks it red"):
//   2. A filter by site has one control for each site that has a row, in the order of the names, and one for all; each
//      row carries its site, so the filter has what to show and hide.
//   3. A row shows its site, its screen, what changed, was, is and why; a was or an is that is null is shown as none.
//   4. A row shows its frames, before and after, at 360 and 1440, each as an image of the file the row names; a side the
//      row has no frames for says so, and shows no image.
//   5. A removed row that is allowed shows the item it names; one that is not is marked red, with the reason.
//   6. A text of a row is escaped, so a row can say `<b>` and be read as that.
//   7. The page loads nothing from another host, and an image's address is the row's own relative path.
//   8. A row of a kind the journal does not hold is refused, loudly.
//   9. The page's first lines say how many rows there are and of each kind, and, where there are any, how many removed
//      rows have no allowed item.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeRow } from "../../../scripts/changes/journal.mjs";
import { parseRemovals } from "../../../scripts/changes/removals.mjs";
import { renderPage } from "../../../scripts/changes/render.mjs";

const REMOVALS = parseRemovals(
	"| № | What goes | Site |\n|---|---|---|\n| 7 | the older text pack | Soup |\n",
	{ sites: ["cloudforest", "cloudsoup"] },
);
const row = (overrides, rows = []) =>
	makeRow(
		{
			site: "cloudsoup",
			screen: "cloudsoup/index.html",
			what: "the count",
			kind: "changed",
			was: "old",
			is: "new",
			why: "areas/*.id",
			removal: null,
			...overrides,
		},
		rows,
	);
const page = (rows) => renderPage({ rows, removals: REMOVALS });
const sectionOf = (html, kind) => {
	const match = html.match(
		new RegExp(`<section[^>]*data-kind="${kind}"[^>]*>[\\s\\S]*?</section>`),
	);
	assert.ok(match, `a section of ${kind}`);
	return match[0];
};

describe("the page of the journal", () => {
	it("the sections are added, removed, changed, in that order, each under a heading with its count", () => {
		const rows = [
			row({ what: "first changed" }),
			row({ kind: "added", was: null, what: "one added" }, []),
		];
		const html = page(rows);
		const at = ["added", "removed", "changed"].map((kind) =>
			html.indexOf(`data-kind="${kind}"`),
		);
		assert.ok(at.every((place) => place > -1));
		assert.deepEqual(
			at,
			[...at].sort((a, b) => a - b),
		);
		assert.match(sectionOf(html, "added"), /Added \(1\)/);
		assert.match(sectionOf(html, "changed"), /Changed \(1\)/);
	});

	it("a section lists its rows in the order of the journal, and the one without a row says it holds none", () => {
		const first = row({ what: "the first thing" });
		const second = row({ what: "the second thing" }, [first]);
		const html = page([first, second]);
		const changed = sectionOf(html, "changed");
		assert.ok(changed.indexOf("the first thing") > -1);
		assert.ok(
			changed.indexOf("the first thing") < changed.indexOf("the second thing"),
		);
		assert.match(sectionOf(html, "added"), /none/i);
		assert.match(sectionOf(html, "removed"), /Removed \(0\)/);
	});

	it("a row appears in the section of its kind and in no other", () => {
		const html = page([row({ what: "unique words of a change" })]);
		assert.equal(
			sectionOf(html, "changed").includes("unique words of a change"),
			true,
		);
		assert.equal(
			sectionOf(html, "added").includes("unique words of a change"),
			false,
		);
		assert.equal(
			sectionOf(html, "removed").includes("unique words of a change"),
			false,
		);
	});

	it("the filter has a control for each site with a row, sorted by name, and one for all", () => {
		const forest = row({ site: "cloudforest" });
		const soup = row({ site: "cloudsoup" });
		const second = row({ site: "cloudsoup" }, [soup]);
		const html = page([soup, forest, second]);
		const controls = [
			...html.matchAll(/<button[^>]*data-filter="([^"]*)"/g),
		].map((match) => match[1]);
		assert.deepEqual(controls, ["all", "cloudforest", "cloudsoup"]);
	});

	it("each row carries its site, so the filter can show and hide it", () => {
		const html = page([
			row({ site: "cloudforest" }),
			row({ site: "cloudsoup" }),
		]);
		assert.equal(html.match(/<article[^>]*data-site="cloudforest"/g).length, 1);
		assert.equal(html.match(/<article[^>]*data-site="cloudsoup"/g).length, 1);
	});

	it("a row shows its site, screen, what, was, is and why", () => {
		const html = page([
			row({
				screen: "cloudsoup/index.html?q=ebs",
				what: "the result count",
				was: "three results",
				is: "four results",
				why: "areas/*.services",
			}),
		]);
		for (const text of [
			"cloudsoup",
			"cloudsoup/index.html?q=ebs",
			"the result count",
			"three results",
			"four results",
			"areas/*.services",
		]) {
			assert.ok(html.includes(text), text);
		}
	});

	it("a was or an is that is null is shown as none", () => {
		const html = page([row({ kind: "added", was: null, what: "a new line" })]);
		assert.match(sectionOf(html, "added"), /Was<\/dt>\s*<dd[^>]*>none</);
	});

	it("a changed row shows four images, before and after at 360 and 1440, each of the file the row names", () => {
		const html = page([row({})]);
		const images = [
			...sectionOf(html, "changed").matchAll(/<img[^>]*src="([^"]*)"/g),
		].map((match) => match[1]);
		assert.deepEqual(images, [
			"frames/cloudsoup-001-before-360.png",
			"frames/cloudsoup-001-after-360.png",
			"frames/cloudsoup-001-before-1440.png",
			"frames/cloudsoup-001-after-1440.png",
		]);
	});

	it("an added row shows its frames after only, and says that nothing was there before", () => {
		const html = page([row({ kind: "added", was: null })]);
		const added = sectionOf(html, "added");
		assert.equal([...added.matchAll(/<img/g)].length, 2);
		assert.equal(added.includes("-before-"), false);
		assert.match(added, /no frame before/i);
	});

	it("a removed row shows its frames before only, and says that nothing is there after", () => {
		const html = page([row({ kind: "removed", is: null, removal: 7 })]);
		const removed = sectionOf(html, "removed");
		assert.equal([...removed.matchAll(/<img/g)].length, 2);
		assert.equal(removed.includes("-after-"), false);
		assert.match(removed, /no frame after/i);
	});

	it("a removed row that is allowed shows its item and is not marked red", () => {
		const removed = sectionOf(
			page([row({ kind: "removed", is: null, removal: 7 })]),
			"removed",
		);
		assert.match(removed, /the older text pack/);
		assert.equal(removed.includes("is-red"), false);
	});

	it("a removed row that names no item is marked red with the reason", () => {
		const removed = sectionOf(
			page([row({ kind: "removed", is: null, removal: null })]),
			"removed",
		);
		assert.match(removed, /<article[^>]*class="[^"]*is-red/);
		assert.match(removed, /names no item/);
	});

	it("a removed row that names an item the list lacks is marked red", () => {
		const removed = sectionOf(
			page([row({ kind: "removed", is: null, removal: 99 })]),
			"removed",
		);
		assert.match(removed, /<article[^>]*class="[^"]*is-red/);
		assert.match(removed, /not on the list/);
	});

	it("a row that is not removed is never marked red", () => {
		const html = page([row({}), row({ kind: "added", was: null }, [row({})])]);
		assert.doesNotMatch(html, /<article[^>]*is-red/);
	});

	it("the first lines say how many rows there are, and how many removed rows have no allowed item", () => {
		const goodRemoval = row({ kind: "removed", is: null, removal: 7 });
		const noItem = row({ kind: "removed", is: null, removal: null }, [
			goodRemoval,
		]);
		const withRed = page([goodRemoval, noItem]);
		assert.match(
			withRed,
			/2 rows: 0 added, 2 removed, 0 changed\. 1 removed without an allowed item\./,
		);
		assert.match(
			page([goodRemoval]),
			/1 row: 0 added, 1 removed, 0 changed\.</,
		);
		assert.equal(
			page([goodRemoval]).includes("without an allowed item"),
			false,
		);
	});

	it("a text of a row is escaped", () => {
		const html = page([row({ what: 'a <b>bold</b> & "quoted" claim' })]);
		assert.equal(html.includes("<b>bold</b>"), false);
		assert.ok(
			html.includes("a &lt;b&gt;bold&lt;/b&gt; &amp; &quot;quoted&quot; claim"),
		);
	});

	it("the page loads nothing from another host", () => {
		const html = page([row({})]);
		assert.equal(/(?:src|href)="(?:https?:)?\/\//.test(html), false);
	});

	it("a page of no rows says the journal holds none and still has its three sections", () => {
		const html = page([]);
		for (const kind of ["added", "removed", "changed"])
			assert.ok(sectionOf(html, kind));
		assert.match(html, /holds no row/i);
	});

	it("a row of a kind the journal does not hold is refused", () => {
		const bad = { ...row({}), kind: "moved" };
		assert.throws(() => page([bad]), /kind/);
	});
});
