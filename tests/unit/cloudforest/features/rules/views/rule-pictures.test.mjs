// The Rules renderer refuses an unregistered specimen kind.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { renderRulePicture } from "../../../../../../src/cloudforest/features/rules/views/rule-pictures.mjs";
import { shortSheet } from "../../../../../support/cloudforest/build-markup.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const RULE_PICTURE_BOX_SHADOW_PATTERN =
	/\.rule-picture :is\([^}]+\{[^}]*box-shadow:\s*none;[^}]*filter:\s*none/;

const SPAN_CLASS_CARD_LAST_PATTERN =
	/<span class="card last-card-face"[^>]*data-kind="joker".*?<\/span><\/span>/s;

const FOLLOW_TOP_CARD_SUIT_PATTERN =
	/Follow the top card's suit, or the suit marked in its corner\./;

const UNREGISTERED_PATTERN = /unregistered/;

const SPAN_CLASS_CORNER_RANK_PATTERN =
	/<span class="corner"><b class="rank"[^>]*>★<\/b><svg class="sign" data-suit="cone"/;

const FOLLOW_MARK_PATTERN = /follow-mark/;

it("rejects a picture that has no registered drawing", () => {
	assert.throws(
		() =>
			renderRulePicture({
				markup: {},
				picture: "unregistered",
				game: "last-card",
				book: {
					shared: { deck: {} },
				},
			}),
		new RegExp(UNREGISTERED_PATTERN),
	);
});

{
	const read = readOwnedSource;

	it("rule illustrations have no card or icon shadow", () => {
		assert.match(
			read("features/rules/views/rules.css"),
			RULE_PICTURE_BOX_SHADOW_PATTERN,
		);
	});
}

readPageInputs();

it("the Last card rules show the suit to follow in the joker's corner, under its star, as a card shows its rank and suit", () => {
	const sheet = shortSheet("last-card");
	assert.match(sheet, FOLLOW_TOP_CARD_SUIT_PATTERN);
	const joker = SPAN_CLASS_CARD_LAST_PATTERN.exec(sheet)?.[0] ?? "";
	assert.match(joker, SPAN_CLASS_CORNER_RANK_PATTERN);
	assert.doesNotMatch(joker, FOLLOW_MARK_PATTERN);
});
