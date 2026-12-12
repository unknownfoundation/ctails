// Digit-bearing names belong to each product's own allow-list.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { figuresInWords } from "../../../scripts/build/page-checks.mjs";
import { archive, PRODUCTS, readJson, runSite, writeJson } from "./archive.mjs";
import { ROOT } from "../../lib/roots.mjs";

it("P63 accepts each product’s configured name and slots, and refuses a similar word at build time", (t) => {
	for (const product of PRODUCTS) {
		const { namesWithFigures } = readJson(
			ROOT,
			join("src", product, "config/site.json"),
		);
		const allowed = namesWithFigures[0];
		const near = allowed + "9";
		const findings = [];
		figuresInWords(
			[
				["allowed", allowed],
				["count", "Take {n2} more"],
				["near", near],
			],
			namesWithFigures,
			(finding) => findings.push(finding),
		);
		assert.deepEqual(
			findings,
			["a figure typed into the word near: " + near],
			product,
		);
	}
	const root = archive(t);
	const configPath = "src/cloudballoon/config/site.json";
	const config = readJson(root, configPath);
	const localePath = "src/cloudballoon/locales/site.json";
	const locale = readJson(root, localePath);
	config.namesWithFigures.push("Scratch balloon 7");
	writeJson(root, configPath, config);
	writeJson(root, localePath, { ...locale, description: "Scratch balloon 7" });
	const accepted = runSite(root, "scripts/build/build.mjs", "cloudballoon");
	assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
	writeJson(root, localePath, { ...locale, description: "Scratch balloon 8" });
	const refused = runSite(root, "scripts/build/build.mjs", "cloudballoon");
	assert.equal(refused.status, 1, refused.stdout + refused.stderr);
	assert.match(
		refused.stdout + refused.stderr,
		/a figure typed into the word site\.description: Scratch balloon 8/,
	);
});
