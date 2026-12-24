import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyPageWord,
	applyScriptWords,
	applyTableWords,
	formatWord,
	formatWordParts,
	hasWord,
} from "../../../../src/cloudforest/shared/script-word-book.mjs";

it("keeps supplied forms, applies deferred forms, and preserves a node in a word slot", () => {
	applyScriptWords({ "score.points": { one: "{name} earned one point" } });
	applyPageWord("score.points", "one", " Retired ");
	applyPageWord("score.points", "many", " {name} earned {count} points ");
	applyTableWords({ "game.ladder": { one: "Ladder" } });
	assert.equal(
		formatWord("score.points", { name: "Fern {one}" }, 1),
		"Fern {one} earned one point",
	);
	const portrait = {};
	assert.deepEqual(
		formatWordParts("score.points", { name: portrait, count: "2" }, 2),
		[portrait, " earned ", "2", " points"],
	);
	assert.equal(hasWord("game.ladder"), true);
	assert.equal(formatWord("game.ladder"), "Ladder");
});
