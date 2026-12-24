import assert from "node:assert/strict";
import test from "node:test";
import { resolveEntryIcons } from "../../../../../src/cloudsunset/build/content/icons.mjs";

const missingIconPattern =
	/old-service: missing service icon Arch_Absent-Example_64\.svg.*assets\/icons\/aws/;

test("leaves a record without artwork for the letter tile", () => {
	assert.deepEqual(
		[...resolveEntryIcons([{ id: "old-service", icon: null }])],
		[],
	);
});

test("refuses a named AWS icon absent from the family package", () => {
	assert.throws(
		() =>
			resolveEntryIcons([
				{
					id: "old-service",
					icon: { kind: "package", file: "Arch_Absent-Example_64.svg" },
				},
			]),
		missingIconPattern,
	);
});
