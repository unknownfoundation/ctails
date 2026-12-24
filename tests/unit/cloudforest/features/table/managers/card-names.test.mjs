// passes the printed rank, kind and caption to the spoken name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { formatCardName } from "../../../../../../src/cloudforest/features/table/managers/card-names.mjs";
import { applyScriptWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

it("speaks the printed rank, kind and caption when present, preserving rank and kind without a caption", (test) => {
	const page = builtDocument(
		'<html><body><main id="main"><div id="table"><div class="card" data-kind="what"><span class="rank"> 7 </span><span class="caption"> Storage </span></div></div></main></body></html>',
	);
	const card = page.querySelector(".card");
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	startBoardPage({ params: {} });
	applyScriptWords({
		"kind.what": { one: "What" },
		"announce.card": { one: "{rank} {kind}" },
		"announce.cardCaption": { one: "{card}, {caption}" },
	});
	const speak = formatCardName;
	assert.equal(speak(card), "7 What, Storage");
	card.querySelector(".caption").remove();
	assert.equal(speak(card), "7 What");
});
