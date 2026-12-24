import assert from "node:assert/strict";
import test from "node:test";
import { renderShutDownLine } from "../../../../../../src/cloudsunset/features/register/views/shut-down-line.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("Ended by starts folded, empty and hidden before a day is applied", () => {
	const doc = builtDocument(renderShutDownLine());
	const group = doc.querySelector(".gone-by");
	assert.deepEqual(
		[group.hidden, group.open, group.querySelector(".rows").children.length],
		[true, false, 0],
	);
});
