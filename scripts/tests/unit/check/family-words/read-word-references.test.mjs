import assert from "node:assert/strict";
import { it } from "node:test";
import { readWordReferences } from "../../../../check/family-words/read-word-references.mjs";

it("retains route words reached through a computed prefix and ignores commented literals", () => {
	const read = readWordReferences(
		[
			["src/shared/about.mjs", 'const key = (part) => "about." + part;'],
			["src/shared/page.html", "<p>common.caption</p><!-- common.held -->"],
		],
		[{ namespace: "about", record: { order: ["cloudsoup"] } }],
	);

	assert.equal(read("about.cloudsoup"), true);
	assert.equal(read("about.cloudsunset"), false);
	assert.equal(read("common.caption"), true);
	assert.equal(read("common.held"), false);
});
