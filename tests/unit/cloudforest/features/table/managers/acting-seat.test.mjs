// announces a new acting seat just once at a settled turn.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { bindTableSeats } from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { bindSpokenWordField } from "../../../../../../src/cloudforest/adapters/script-words.mjs";
import { applyActingSeat } from "../../../../../../src/cloudforest/features/table/managers/acting-seat.mjs";
import { bindBoardNames } from "../../../../../../src/cloudforest/features/table/managers/seat-names.mjs";
import { clearPreviousView } from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

it("announces a new acting seat just once at a settled turn", (test) => {
	const calls = [];
	const page = builtDocument(
		'<html><body><main id="main"><div id="table"><div data-seat="b"><div class="who"><b>Rowan</b></div></div></div></main></body></html>',
	);
	const seat = page.querySelector('[data-seat="b"]');
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	startBoardPage({ params: {} });
	bindTableSeats([seat]);
	clearPreviousView();
	bindSpokenWordField({
		set textContent(text) {
			if (text) calls.push(text);
		},
	});
	applyScriptWords({ "announce.turn": { one: "announce.turn {name}" } });
	bindBoardNames(() => ["Unused suggestion"]);
	const position = {
		seats: [{ id: "b", slots: [0] }],
		playerNames: { b: "Rowan" },
	};
	const paint = applyActingSeat;
	paint({ ...position, question: null }, { inTurn: "b", gold: "b" });
	paint({ ...position, question: { id: "card" } }, { inTurn: "b", gold: "b" });
	assert.deepEqual(calls, ["announce.turn Rowan"]);
	assert.equal(seat.getAttribute("aria-current"), "true");
});
