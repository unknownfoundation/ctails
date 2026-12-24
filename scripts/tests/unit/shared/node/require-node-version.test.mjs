import assert from "node:assert/strict";
import { it } from "node:test";
import { readFileSync } from "node:fs";
import { readNodeVersionResult } from "../../../../shared/node/require-node-version.mjs";

const NODE_VERSION_GUARD_IMPORT_PATTERN =
	/^import "\.\.\/\.\.\/shared\/node\/require-node-version\.mjs";$/m;

it("selects the runtime by its major version", () => {
	assert.deepEqual(readNodeVersionResult("20.0.0"), {
		code: 1,
		message: "CTales requires Node.js 24 (found 20.0.0).\n",
	});
	assert.deepEqual(readNodeVersionResult("99.0.0"), {
		code: 1,
		message: "CTales requires Node.js 24 (found 99.0.0).\n",
	});
	assert.deepEqual(readNodeVersionResult("24.99.99"), { code: 0, message: "" });
});

it("the gates entry imports the Node version requirement that refuses Node 20", () => {
	assert.deepEqual(readNodeVersionResult("20.0.0"), {
		code: 1,
		message: "CTales requires Node.js 24 (found 20.0.0).\n",
	});
	const gate = readFileSync(
		new URL("../../../../run/gates/gates.mjs", import.meta.url),
		"utf8",
	);
	assert.match(gate, NODE_VERSION_GUARD_IMPORT_PATTERN);
});
