import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildAcceptanceCountPattern,
	SITE_GATES,
} from "../../../../run/gates/settings.mjs";

const BROWSER_SERVE_FETCH_GENERATE_PATTERN = /browser|serve|fetch|generate/;

it("runs static checks before building and checks the published files last", () => {
	assert.deepEqual(
		SITE_GATES.check.map(({ name }) => name),
		["unused", "spelling", "imports", "duplicates", "build", "checks"],
	);
	assert.ok(
		SITE_GATES.check.every(
			({ args }) =>
				!args.some((arg) => BROWSER_SERVE_FETCH_GENERATE_PATTERN.test(arg)),
		),
	);
});

it("requires the whole supplied public product count to be accepted", () => {
	for (const products of [1, 4]) {
		const pattern = buildAcceptanceCountPattern(products);
		assert.ok(pattern instanceof RegExp);
		assert.match(
			`accept: ${products} products, ${products} accepted, 0 refused`,
			pattern,
		);
		assert.doesNotMatch(
			`accept: ${products} products, ${products - 1} accepted, 1 refused`,
			pattern,
		);
	}
});
