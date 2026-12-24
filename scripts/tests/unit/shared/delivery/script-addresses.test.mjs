import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildScriptAddress,
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../../shared/delivery/script-addresses.mjs";

it("resolves the delivered hash and keeps fragments when reading a logical address", () => {
	const source = "/dist/site/page.js";
	const name = buildScriptAddress("page.js", "abc");
	assert.equal(name, "page.ba7816bf8f01cfea.js");
	assert.equal(readLogicalScriptAddress(`${name}#anchor`), "page.js#anchor");
	assert.equal(
		findScriptAddress(source, (folder) => {
			assert.equal(folder, "/dist/site");
			return ["page.js", "other.js", name];
		}),
		`/dist/site/${name}`,
	);
	assert.equal(
		findScriptAddress(source, () => ["page.js"]),
		source,
	);
	assert.equal(
		findScriptAddress("/dist/site/page.html", () =>
			assert.fail("non-script path read"),
		),
		"/dist/site/page.html",
	);
});

it("selects the first hashed entry for a logical address when both match", () => {
	const old = "page.0123456789abcdef.js";
	const next = "page.fedcba9876543210.js";
	const source = "/dist/site/page.js";
	assert.equal(
		findScriptAddress(source, () => [old, next]),
		`/dist/site/${old}`,
	);
	assert.equal(
		findScriptAddress(source, () => [next, old]),
		`/dist/site/${next}`,
	);
});
