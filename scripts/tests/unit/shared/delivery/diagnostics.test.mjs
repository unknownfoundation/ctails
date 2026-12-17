import assert from "node:assert/strict";
import { it } from "node:test";
import {
	countLineNumber,
	formatDiagnosticText,
} from "../../../../shared/delivery/diagnostics.mjs";

it("retains forty characters and appends an ellipsis only to a longer excerpt", () => {
	const forty = "0123456789012345678901234567890123456789";

	assert.equal(formatDiagnosticText(forty), forty);
	assert.equal(formatDiagnosticText(forty + "x"), forty + "...");
});

it("counts a source offset from line one across line breaks", () => {
	const source = "alpha\nbeta\ngamma";

	assert.equal(countLineNumber(source, 0), 1);
	assert.equal(countLineNumber(source, 5), 1);
	assert.equal(countLineNumber(source, 6), 2);
	assert.equal(countLineNumber(source, 12), 3);
});
