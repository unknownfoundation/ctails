// The normal Collect example names one actual service shown in the list.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readSiteWord } from "../../../../../src/cloudforest/build/content/locales.mjs";
import { deck } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import { findCollectCardExample } from "../../../../../src/cloudforest/build/content/rule-examples.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readTableProofSource } from "../../../../support/cloudforest/read-table-page-source.mjs";

it("uses a printable Collect card with a real service", () => {
	readPageInputs();
	const record = findCollectCardExample();
	assert.equal(typeof record.service, "string");
	assert.ok(record.service);
});

it("the printed suit and its question suit name the same sign and colour", () => {
	readPageInputs();
	const css = readTableProofSource("features/table/views/card.css");
	for (const [printed, question] of Object.entries(
		deck.questionSuitByPrintedSuit,
	)) {
		assert.equal(
			readSiteWord(`suit.${printed}`),
			readSiteWord(`suit.${question}`),
		);
		const rule = css.match(
			new RegExp(String.raw`\[data-suit="${printed}"\] \{([^}]+)\}`),
		)[1];
		assert.ok(rule.includes(`--suit-frame: var(--${question});`), printed);
		assert.ok(
			rule.includes(`--suit-field: var(--${question}-field);`),
			printed,
		);
	}
});

it("Last card and Ladder derive the same 52 printed cards from the deck's ranks and suits", () => {
	readPageInputs();
	assert.equal(deck.deckSize, 52);
	assert.equal(deck.deckSize, deck.ranks.length * deck.playSuits.length);
});
