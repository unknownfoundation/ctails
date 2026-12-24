// Print the letter as text and keep a decorative symbol out of focus.

import { readTableProofSource as readOwnedSource } from "../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderServiceLetterTile,
	renderDrawingUse,
} from "../../../../../src/cloudforest/build/content/drawings.mjs";

it("escapes a service letter before placing it in the tile", () => {
	assert.ok(renderServiceLetterTile("<").includes("&lt;</text>"));
});

it("writes the specified symbol without making it focusable", () => {
	assert.ok(
		renderDrawingUse("deck-arrow", "", "focusable").includes(
			'aria-hidden="true" focusable="false"',
		),
	);
});

{
	const read = readOwnedSource;

	it("the lantern casts only a contact shadow, centred under its base and whole inside its drawing", () => {
		const symbol = read("assets/drawings/sprite.svg").match(
			/<symbol id="lantern" viewBox="0 0 (\d+) (\d+)">(.*?)<\/symbol>/s,
		);
		const width = Number(symbol[1]);
		const [, cx, rx] = symbol[3]
			.match(
				/<ellipse class="lantern-shade" cx="([\d.]+)" cy="[\d.]+" rx="([\d.]+)"/,
			)
			.map(Number);
		const base = symbol[3]
			.match(/<rect class="lantern-metal" x="([\d.]+)" y="73" width="([\d.]+)"/)
			.slice(1)
			.map(Number);
		assert.equal(cx, base[0] + base[1] / 2);
		assert.ok(cx - rx >= 0 && cx + rx <= width);
	});

	it("draws the moth and the firefly as the ladybird and the crow are drawn: in lines, with a gem of each of the four suits", () => {
		const sprite = read("assets/drawings/sprite.svg");
		for (const joker of ["moth", "firefly", "ladybird", "crow"]) {
			const symbol =
				new RegExp(
					'<symbol id="game-icon-' + joker + '"[^>]*>([\\s\\S]*?)</symbol>',
				).exec(sprite)?.[1] ?? "";
			assert.ok(symbol, joker + " is drawn");
			for (const suit of ["what", "when", "which", "how"])
				assert.match(
					symbol,
					new RegExp("var\\(--" + suit + "[,)]"),
					joker + " carries the " + suit + " gem",
				);
			assert.match(
				symbol,
				/stroke="currentColor"|stroke-linecap/,
				joker + " is drawn in lines",
			);
		}
	});
}
