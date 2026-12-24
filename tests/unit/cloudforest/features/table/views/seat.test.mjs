// The printed seat's hand control references the hand it can open.

import assert from "node:assert/strict";
import { it } from "node:test";
import { PAGE_ASSETS } from "../../../../../../scripts/build/render-pages/settings.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { readTableMarkup } from "../../../../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { renderSeats } from "../../../../../../src/cloudforest/features/table/views/seat.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const FOCUS_WITHIN_RAISE_PATTERN = /[^{}]*:focus-within[^{}]*\{[^}]*--raise/;

const HOVER_PICK_FOCUS_VISIBLE_PATTERN =
	/:hover,\s*:has\(\.pick:focus-visible\)\)[^{]*\{[^}]*--raise/;

const DRAW_CARD_PATTERN = /#draw-card\b/;

const DRAW_CARD_FOCUS_VISIBLE_PATTERN = /#draw-card:focus-visible/;

const DRAW_CARD_ENABLED_EDGE_PATTERN =
	/#draw-card:enabled[^{}]*\{[^}]*--edge-play/;

const PICK_ENABLED_LAST_CARD_PATTERN =
	/\.pick:enabled > \.last-card-face:has\(\.effect-corner\)::before \{ inset: var\(--edge-play\); \}/;

const TABLE_DATA_GAME_FLASH_PATTERN =
	/\.table\[data-game="flash"\] \.card \{ outline: none; \}/;

it("connects a waiting seat's toggle and hand through its matching ID", () => {
	readPageInputs();
	const html = renderSeats(readTableMarkup(PAGE_ASSETS.logos));
	assert.ok(html.includes('aria-controls="hand-2" aria-expanded="false"'));
	assert.ok(html.includes('class="hand" id="hand-2"'));
});

{
	const read = readOwnedSource;

	it("the hand rise follows hover or visible keyboard focus", () => {
		const css =
			read("features/table/views/seat.css") +
			read("features/table/views/seat-arrangement.css");
		assert.doesNotMatch(css, FOCUS_WITHIN_RAISE_PATTERN);
		assert.match(css, HOVER_PICK_FOCUS_VISIBLE_PATTERN);
	});

	it("the shared seat stylesheet leaves the deck controls to their owning stylesheet", () => {
		assert.doesNotMatch(
			read("features/table/views/seat.css") +
				read("features/table/views/seat-arrangement.css"),
			DRAW_CARD_PATTERN,
		);
		const deckControls = read("features/table/views/collect.css");
		assert.match(deckControls, DRAW_CARD_FOCUS_VISIBLE_PATTERN);
		assert.match(deckControls, DRAW_CARD_ENABLED_EDGE_PATTERN);
	});

	it("enabled faces in a hand and the current plate use the playable edge; an action card's rim steps inside it; Flash's board carries none", () => {
		const css = read("features/table/views/seat.css");
		for (const selector of [
			".pick:enabled > .card",
			'.seat[aria-current="true"] .plate',
		]) {
			assert.ok(
				css
					.split("}")
					.some(
						(rule) =>
							rule.split("{").at(-2)?.includes(selector) &&
							rule.includes("outline: var(--edge-play) solid var(--gold)"),
					),
				selector,
			);
		}
		assert.match(css, PICK_ENABLED_LAST_CARD_PATTERN);
		assert.match(
			read("features/table/views/flash.css"),
			TABLE_DATA_GAME_FLASH_PATTERN,
		);
	});
}
