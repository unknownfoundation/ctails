// The printed seat's hand control references the hand it can open.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSeats } from "../../../../../../src/cloudforest/features/table/views/seat.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { PAGE_ASSETS } from "../../../../../../scripts/build/render-pages/settings.mjs";
import { readTableMarkup } from "../../../../../../src/cloudforest/build/templates/markup-inputs.mjs";

it("connects a waiting seat's toggle and hand through its matching ID", () => {
	startPageInputs();
	const html = renderSeats(readTableMarkup(PAGE_ASSETS.logos));
	assert.ok(html.includes('aria-controls="hand-2" aria-expanded="false"'));
	assert.ok(html.includes('class="hand" id="hand-2"'));
});

{
	const read = readOwnedSource;

	it("S1.07 the hand rise follows hover or visible keyboard focus", () => {
		const css =
			read("features/table/views/seat.css") +
			read("features/table/views/seat-arrangement.css");
		assert.doesNotMatch(css, /[^{}]*:focus-within[^{}]*\{[^}]*--raise/);
		assert.match(
			css,
			/:hover,\s*:has\(\.pick:focus-visible\)\)[^{]*\{[^}]*--raise/,
		);
	});

	it("the shared seat stylesheet leaves the deck controls to their owning stylesheet", () => {
		assert.doesNotMatch(
			read("features/table/views/seat.css") +
				read("features/table/views/seat-arrangement.css"),
			/#draw-card\b/,
		);
		const deckControls = read("features/table/views/collect.css");
		assert.match(deckControls, /#draw-card:focus-visible/);
		assert.match(deckControls, /#draw-card:enabled[^{}]*\{[^}]*--edge-play/);
	});

	it("S1.08 enabled faces in a hand and the current plate use the playable edge; an action card's rim steps inside it; Flash's board carries none", () => {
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
		assert.match(
			css,
			/\.pick:enabled > \.last-card-face:has\(\.effect-corner\)::before \{ inset: var\(--edge-play\); \}/,
		);
		assert.match(
			read("features/table/views/flash.css"),
			/\.table\[data-game="flash"\] \.card \{ outline: none; \}/,
		);
	});
}
