import assert from "node:assert/strict";
import { test } from "node:test";
import { writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { readMastheadLogo } from "../../../../../src/cloudballoon/build/content/drawings.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";

test("prepares the moving aerostat from the source logo", () => {
	const logo = readMastheadLogo(PAGE_ASSETS.logos);
	assert.ok(logo.includes("masthead-logo"));
	assert.ok(logo.includes("aerostat"));
});
test("reports the missing aerostat without a replacement drawing", (context) => {
	const folder = buildTestScratch("balloon-logo-");
	context.after(() => rmSync(folder, { recursive: true, force: true }));
	writeFileSync(join(folder, "cloud-balloon.svg"), "<svg><g></g></svg>");
	const messages = context.mock.method(process.stderr, "write", () => true);
	assert.equal(readMastheadLogo(folder), "");
	assert.ok(
		messages.mock.calls.some(({ arguments: [message] }) =>
			message.includes("no aerostat group"),
		),
	);
});
