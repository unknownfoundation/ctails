// Unit tests of the family's bar (scripts/build/bar.mjs), on its template as it stands. Claims, from the rule:
//   1. Each product's item leads to that product's address: Cloud Soup's to the site's address, cloudsoup/index.html.
//   2. Every href and src is written relative to the page's folder.
//   3. The item of the product the page belongs to (its folder's first folder) is marked current, on any page of the
//      product, its home or a page under it; no other item is; the bar names one product current.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bar } from "../../../scripts/build/bar.mjs";
import * as problems from "../../../scripts/build/problems.mjs";

const item = (html, product) =>
	html.match(new RegExp(`<a class="fam-item fam-${product}"[^>]*>`))[0];
const CURRENT = 'aria-current="page"';

describe("bar", () => {
	it("leads Cloud Soup's item to the site's address, written from the page's folder", () => {
		assert.match(
			item(bar("cloudballoon"), "soup"),
			/href="\.\.\/cloudsoup\/index\.html"/,
		);
		assert.match(
			item(bar("cloudsoup/storage/amazon-s3"), "soup"),
			/href="\.\.\/\.\.\/index\.html"/,
		);
		assert.match(item(bar("cloudsoup"), "soup"), /href="index\.html"/);
	});

	it("marks the page's own product current on any page under its folder, and no other, with no problem", () => {
		const before = problems.problems;
		for (const [page, own] of [
			["cloudsoup", "soup"],
			["cloudsoup/storage", "soup"],
			["cloudsoup/storage/amazon-s3", "soup"],
			["cloudballoon", "balloon"],
			["cloudsunset", "sunset"],
		]) {
			const html = bar(page);
			for (const product of ["soup", "balloon", "forest", "sunset"])
				assert.equal(
					item(html, product).includes(CURRENT),
					product === own,
					`${page}: ${product}`,
				);
		}
		assert.equal(problems.problems, before);
	});

	it("opens the three named sibling products in the same tab on every product", () => {
		for (const own of ["soup", "balloon", "forest", "sunset"]) {
			const html = bar("cloud" + own);
			for (const sibling of ["soup", "balloon", "forest", "sunset"]) {
				const link = item(html, sibling);
				assert.doesNotMatch(link, / target=/);
				if (own !== sibling) assert.match(link, /aria-label="Cloud [^"]+"/);
			}
		}
	});

	it("writes a logo's address from the page's folder", () => {
		assert.match(
			bar("cloudsoup/storage/amazon-s3"),
			/src="\.\.\/\.\.\/\.\.\/shared\/logos\/cloud-soup\.svg"/,
		);
	});
});
