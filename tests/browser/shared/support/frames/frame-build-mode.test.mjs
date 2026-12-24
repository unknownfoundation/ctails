import assert from "node:assert/strict";
import { after, test } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { readFrameBuildMode } from "./frame-build-mode.mjs";
import { join } from "node:path";

after(stopFixtureTrees);

test("registered comparisons read the mode of each prepared distribution independently", () => {
	const plain = buildCheckFixtureTree({
		".ctales-build.json": { "cloudballoon/index.html": "page-hash" },
	});
	const review = buildCheckFixtureTree({
		".ctales-build.json": {
			"cloudballoon/index.html": "page-hash",
			"cloudforest/review-cases.html": "catalogue-hash",
		},
	});
	const options = { assumeRegisteredReview: true };
	assert.equal(readFrameBuildMode(plain, options), "plain");
	assert.equal(readFrameBuildMode(review, options), "review");
	assert.equal(readFrameBuildMode(plain, options), "plain");
});

test("registered design roots without an inventory retain the review expectation", () => {
	const design = buildCheckFixtureTree({});
	assert.equal(
		readFrameBuildMode(design, { assumeRegisteredReview: true }),
		"review",
	);
	assert.throws(() => readFrameBuildMode(design), { code: "ENOENT" });
});

test("plain and review builds read distinct private inventories beside their delivered trees", () => {
	const root = buildCheckFixtureTree({
		"plain/index.html": "plain",
		"review/index.html": "review",
		[join(".tmp", "plain", ".ctales-build.json")]: {
			"cloudballoon/index.html": "page-hash",
		},
		[join(".tmp", "review", ".ctales-build.json")]: {
			"cloudforest/review-cases.html": "catalogue-hash",
		},
	});
	assert.equal(readFrameBuildMode(join(root, "plain")), "plain");
	assert.equal(readFrameBuildMode(join(root, "review")), "review");
});
