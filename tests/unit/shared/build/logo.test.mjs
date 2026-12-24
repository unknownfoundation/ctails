import assert from "node:assert/strict";
import { it } from "node:test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildLogoParts,
	readLogoBody,
} from "../../../../src/shared/build/logo.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";

it("inlines only the drawing and prefixes each identifier and its references", (test) => {
	const folder = buildTestScratch("logo-");
	test.after(() => rmSync(folder, { force: true, recursive: true }));
	writeFileSync(
		join(folder, "example.svg"),
		'<svg viewBox="0 0 24 24"><!-- note --><title>Example</title><style>rect{fill:red}</style>' +
			'<defs><pattern id="cover"></pattern></defs>\n' +
			'<use href="#cover" fill="url(#cover)"/></svg>',
	);
	const drawing =
		'<defs><pattern id="masthead-cover"></pattern></defs><use href="#masthead-cover" fill="url(#masthead-cover)"/>';

	assert.equal(readLogoBody("example", folder), drawing);
	assert.deepEqual(buildLogoParts("example", "<use", folder), [
		'<defs><pattern id="masthead-cover"></pattern></defs>',
		'<use href="#masthead-cover" fill="url(#masthead-cover)"/>',
	]);
	assert.equal(buildLogoParts("example", "<rect", folder), null);
	assert.deepEqual(buildLogoParts("example", "<defs>", folder), ["", drawing]);
});
