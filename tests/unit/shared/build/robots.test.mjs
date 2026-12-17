import assert from "node:assert/strict";
import { it } from "node:test";
import { writeRobotsMeta } from "../../../../src/shared/build/robots.mjs";

it("the common page writer refuses crawler metadata authored by a page", () => {
	const html =
		'<html><head>\n<meta charset="utf-8">\n<meta name="robots" content="noindex"></head><body></body></html>';

	assert.throws(
		() => writeRobotsMeta(html, ["FirstBot"]),
		/already present outside the family template/,
	);
});
