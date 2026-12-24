import assert from "node:assert/strict";
import { it } from "node:test";
import { formatScriptJson } from "../../../../src/shared/build/format-script-json.mjs";

it("keeps script words as JSON without letting their text close the script", () => {
	const words = {
		"seat.picks": { one: "</script> <b>Picks</b>", many: "Pick" },
	};
	const json = formatScriptJson(words);
	assert.equal(
		json,
		'{"seat.picks":{"one":"\\u003c/script> \\u003cb>Picks\\u003c/b>","many":"Pick"}}',
	);
	assert.deepEqual(JSON.parse(json), words);
});
