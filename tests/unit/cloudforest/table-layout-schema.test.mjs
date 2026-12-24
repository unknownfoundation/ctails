// The same settings accepted by the build with one invalid field at a time.
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requireValidRecord } from "../../../src/shared/build/schema.mjs";

const read = (file) =>
	readSourceRecord(
		readFileSync(resolveSourceUrl("src/cloudforest/config/" + file), "utf8"),
	);
it("accepts the composition and refuses a zero design width, an empty proof and retired Ladder settings", () => {
	const schema = read("table-layout.schema.json"),
		layout = read("table-layout.mjs");
	assert.deepEqual(requireValidRecord(schema, layout), []);
	for (const change of [
		(c) => (c.designWidth = 0),
		(c) => (c.proofBoxes = []),
		(c) => (c.games.ladder.turnStep = 0),
		(c) => (c.games.ladder.board = {}),
	]) {
		const broken = structuredClone(layout);
		change(broken);
		assert.ok(requireValidRecord(schema, broken).length, change.toString());
	}
});

it("refuses settings for retired layout choices", () => {
	const schema = read("table-layout.schema.json"),
		layout = read("table-layout.mjs");
	for (const [parent, key] of [
		[layout, "fullStep"],
		[layout.plate, "gapAbove"],
		[layout.ring, "sideBlock"],
		[layout.centre, "place"],
		[layout.games.flash.board.large, "sidePlateClearance"],
	]) {
		const before = parent[key];
		parent[key] = before ?? 1;
		assert.ok(
			requireValidRecord(schema, layout).some((issue) => issue.includes(key)),
			key,
		);
		delete parent[key];
	}
});
