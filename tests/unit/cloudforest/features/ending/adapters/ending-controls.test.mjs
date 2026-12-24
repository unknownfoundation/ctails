// The two ending actions each carry the selected intent.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readEndingHeading,
	bindEndingActionListeners,
} from "../../../../../../src/cloudforest/features/ending/adapters/ending-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const endingPage = () =>
	builtDocument(`
		<main><h1 id="table-h">Table</h1>
			<section id="end">
				<h1 id="end-heading">Result</h1>
				<a id="end-other" href="index.html">Choose a game</a>
				<button id="end-again">Play again</button>
			</section>
		</main>
	`);

for (const [control, intent] of [
	["end-again", "replay"],
	["end-other", "new game"],
]) {
	it(`prevents the default click before requesting ${intent}`, () => {
		const page = endingPage();
		const event = new Event("click", { cancelable: true });
		const intents = [];

		bindEndingActionListeners(
			page,
			() => intents.push(["replay", event.defaultPrevented]),
			() => intents.push(["new game", event.defaultPrevented]),
		);
		page.getElementById(control).onclick(event);

		assert.deepEqual(intents, [[intent, true]]);
	});
}

it("reads the result heading from the ending screen", () => {
	const page = endingPage();

	assert.equal(readEndingHeading(page).textContent, "Result");
});
