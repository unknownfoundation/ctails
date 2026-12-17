import assert from "node:assert/strict";
import { it } from "node:test";
import { findFunctionException } from "../../../../check/const-functions/find-function-exception.mjs";
import { parseScript } from "../../../../shared/syntax/read-program.mjs";

it("allows explicit generator syntax while leaving ordinary functions subject to the arrow rule", () => {
	const [generator, ordinary] = parseScript(
		"function* produce() { yield 1; } function read() { return 1; }",
		"functions.mjs",
	).body;
	assert.equal(findFunctionException(generator), "generator");
	assert.equal(findFunctionException(ordinary), undefined);
});
