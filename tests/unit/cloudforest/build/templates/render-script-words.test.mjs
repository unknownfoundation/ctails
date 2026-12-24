// The rendered script copies selected words for the live table without changing their form.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderScriptWords,
	selectTableWords,
} from "../../../../../src/cloudforest/build/templates/render-script-words.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";

it("puts selected table words in the script's JSON carrier", () => {
	startPageInputs();
	const markup = renderScriptWords();
	const json = markup.slice(
		markup.indexOf(">") + 1,
		markup.indexOf("</script>"),
	);
	const words = JSON.parse(json);
	assert.deepEqual(words["game.flash"], { one: "Flash cards" });
	assert.ok(Object.keys(selectTableWords()).length > 0);
});
