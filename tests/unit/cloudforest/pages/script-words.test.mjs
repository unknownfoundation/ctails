// The rendered script copies selected words for the live table without changing their form.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderScriptWords,
	selectTableWords,
} from "../../../../src/cloudforest/pages/script-words.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("puts selected table words in the script's JSON carrier", () => {
	initializePageInputs();
	const markup = renderScriptWords();
	const json = markup.slice(
		markup.indexOf(">") + 1,
		markup.indexOf("</script>"),
	);
	const words = JSON.parse(json);
	assert.deepEqual(words["game.flash"], { one: "Flash cards" });
	assert.ok(Object.keys(selectTableWords()).length > 0);
});
