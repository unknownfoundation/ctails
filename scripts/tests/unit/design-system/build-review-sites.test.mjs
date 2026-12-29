import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReviewSites } from "../../../design-system/build-review-sites.mjs";

const places = {
	root: "/orchard",
	dist: "/orchard/reports/design-system/dist",
};

const recordBuild = (statuses) => {
	const calls = [];
	return {
		calls,
		effects: {
			openScratch: (root) => {
				calls.push(["open", root]);
				return "/scratch";
			},
			runBuild: (scratch, site) => {
				calls.push(["build", scratch, site]);
				return { status: statuses[site] };
			},
			writeSites: (scratch, dist) => calls.push(["write", scratch, dist]),
			closeScratch: (scratch) => calls.push(["close", scratch]),
		},
	};
};

it("builds each site in one scratch copy and writes them to the menu's own folder", () => {
	const { calls, effects } = recordBuild({ apple: 0, pear: 0 });
	buildReviewSites(["apple", "pear"], places, effects);

	assert.deepEqual(calls, [
		["open", "/orchard"],
		["build", "/scratch", "apple"],
		["build", "/scratch", "pear"],
		["write", "/scratch", places.dist],
		["close", "/scratch"],
	]);
});

it("names the site whose build failed, writes nothing and closes the scratch copy", () => {
	for (const status of [1, null]) {
		const { calls, effects } = recordBuild({ apple: status, pear: 0 });
		assert.throws(() => buildReviewSites(["apple", "pear"], places, effects), {
			message: "the build of apple failed",
		});
		assert.deepEqual(
			calls.map(([step]) => step),
			["open", "build", "close"],
		);
	}
});
