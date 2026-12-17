// The family bar keeps navigation within the project in the same tab.
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import assert from "node:assert/strict";
import { after, before, describe, it, mock } from "node:test";
import { renderBar } from "../../../../src/shared/build/render-bar.mjs";
import { readBuildProblemCount } from "../../../../src/shared/build/problems.mjs";
import { parse, listMarkupNodes } from "../../../../src/shared/build/html.mjs";
import { readCheckoutAsSourceValues } from "../../../../scripts/shared/testing/fixtures/checkout-source-values.mjs";

let restoreInputPresence;
before(() => {
	restoreInputPresence = readCheckoutAsSourceValues({ mock });
});
after(() => restoreInputPresence?.());

it("OW.20 the four products share the current tab while the maker uses a new one", () => {
	for (const product of [
		"cloudsoup",
		"cloudballoon",
		"cloudforest",
		"cloudsunset",
	]) {
		const links = [
			...listMarkupNodes(
				parse(renderBar(product, { templatePath: PAGE_ASSETS.bar })),
			),
		].filter((node) => node.name === "a");
		const sites = links.filter((link) =>
			link.attributes.class.split(" ").includes("fam-item"),
		);
		assert.deepEqual(
			sites.map((link) => link.attributes.target),
			Array(4).fill(undefined),
		);
		for (const link of sites)
			if (!link.attributes["aria-current"])
				assert.match(link.attributes["aria-label"], /^Cloud [^"]+$/);
		const maker = links.find((link) =>
			link.attributes.class.includes("fam-maker"),
		);
		assert.equal(maker.attributes.target, "_blank");
		assert.equal(maker.attributes.rel, "noopener");
	}
});

const findBarLink = (html, product) =>
	html.match(new RegExp(`<a class="fam-item fam-${product}"[^>]*>`))[0];
const CURRENT = 'aria-current="page"';

describe("bar", () => {
	it("leads Cloud Soup's item to the site's address, written from the page's folder", () => {
		assert.match(
			findBarLink(
				renderBar("cloudballoon", { templatePath: PAGE_ASSETS.bar }),
				"soup",
			),
			/href="\.\.\/cloudsoup\/index\.html"/,
		);
		assert.match(
			findBarLink(
				renderBar("cloudsoup/storage/amazon-s3", {
					templatePath: PAGE_ASSETS.bar,
				}),
				"soup",
			),
			/href="\.\.\/\.\.\/index\.html"/,
		);
		assert.match(
			findBarLink(
				renderBar("cloudsoup", { templatePath: PAGE_ASSETS.bar }),
				"soup",
			),
			/href="index\.html"/,
		);
	});

	it("marks the page's own product current on any page under its folder, and no other, with no problem", () => {
		const before = readBuildProblemCount();

		for (const [page, own] of [
			["cloudsoup", "soup"],
			["cloudsoup/storage", "soup"],
			["cloudsoup/storage/amazon-s3", "soup"],
			["cloudballoon", "balloon"],
			["cloudsunset", "sunset"],
		]) {
			const html = renderBar(page, { templatePath: PAGE_ASSETS.bar });
			for (const product of ["soup", "balloon", "forest", "sunset"])
				assert.equal(
					findBarLink(html, product).includes(CURRENT),
					product === own,
					`${page}: ${product}`,
				);
		}
		assert.equal(readBuildProblemCount(), before);
	});

	it("writes a logo's address from the page's folder", () => {
		assert.match(
			renderBar("cloudsoup/storage/amazon-s3", {
				templatePath: PAGE_ASSETS.bar,
			}),
			/src="\.\.\/\.\.\/\.\.\/shared\/logos\/cloud-soup\.svg"/,
		);
	});
});
