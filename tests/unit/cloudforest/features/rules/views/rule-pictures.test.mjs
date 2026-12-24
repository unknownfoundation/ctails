// The Rules renderer refuses an unregistered specimen kind.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderRulePicture } from "../../../../../../src/cloudforest/features/rules/views/rule-pictures.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { shortSheet } from "../../../../../support/cloudforest/build-markup.mjs";

it("rejects a picture that has no registered drawing", () => {
	assert.throws(
		() =>
			renderRulePicture({}, "unregistered", "last-card", {
				shared: { deck: {} },
			}),
		/unregistered/,
	);
});

{
	const read = readOwnedSource;

	it("OW.08 rule illustrations have no card or icon shadow", () => {
		assert.match(
			read("features/rules/views/rules.css"),
			/\.rule-picture :is\([^}]+\{[^}]*box-shadow:\s*none;[^}]*filter:\s*none/,
		);
	});
}

initializePageInputs();

it("the Last card rules show the suit to follow in the joker's corner, under its star, as a card shows its rank and suit", () => {
	const sheet = shortSheet("last-card");
	assert.match(
		sheet,
		/Follow the top card's suit, or the suit marked in its corner\./,
	);
	const joker =
		/<span class="card last-card-face"[^>]*data-kind="joker".*?<\/span><\/span>/s.exec(
			sheet,
		)?.[0] ?? "";
	assert.match(
		joker,
		/<span class="corner"><b class="rk"[^>]*>★<\/b><svg class="sign" data-suit="cone"/,
	);
	assert.doesNotMatch(joker, /follow-mark/);
});
