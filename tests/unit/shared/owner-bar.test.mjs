// The family bar keeps navigation within the project in the same tab.
import assert from "node:assert/strict";
import { it } from "node:test";
import { bar } from "../../../scripts/build/bar.mjs";
import { parse, walk } from "../../../scripts/check/html.mjs";

it("OW.20 the four products share the current tab while the maker uses a new one", () => {
	for (const product of [
		"cloudsoup",
		"cloudballoon",
		"cloudforest",
		"cloudsunset",
	]) {
		const links = [...walk(parse(bar(product)))].filter(
			(node) => node.name === "a",
		);
		const sites = links.filter((link) =>
			link.attributes.class.split(" ").includes("fam-item"),
		);
		assert.deepEqual(
			sites.map((link) => link.attributes.target),
			Array(4).fill(undefined),
		);
		const maker = links.find((link) =>
			link.attributes.class.includes("fam-maker"),
		);
		assert.equal(maker.attributes.target, "_blank");
		assert.equal(maker.attributes.rel, "noopener");
	}
});
