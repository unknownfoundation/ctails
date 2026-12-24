import assert from "node:assert/strict";
import { it } from "node:test";
import {
	PAGE,
	SCRIPT,
	EXCEPTIONS,
	aws,
	approved,
	sourceLinkReport,
	inspectSourceLinks,
} from "../../../../shared/testing/fixtures/source-link-values.mjs";

it("runs the source law without a selector on a product build", async () => {
	const root = {
		[EXCEPTIONS]: [],
		"src/cloudballoon/build/config.mjs": {},
		[PAGE]:
			'<a href="index.html">Balloon</a><a href="https://example.org/">Guide</a>',
	};
	const result = await inspectSourceLinks(root);

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${PAGE}:1: leaves its product without a new tab`),
		),
	);
});

it("fails if an exception is stale or if no built markup was read", async () => {
	const stale = await sourceLinkReport({ [PAGE]: approved }, [
		[PAGE, "page", "aws-component", PAGE, 1, aws],
	]);

	assert.equal(stale.code, 1, stale.stderr);
	assert.ok(stale.lines.some((line) => line.includes("unused exception")));

	const empty = await sourceLinkReport({ [SCRIPT]: "" });

	assert.equal(empty.code, 1, empty.stderr);
	assert.ok(empty.lines.some((line) => line.includes("read no built pages")));
});
