// Print the letter as text and keep a decorative symbol out of focus.

import { readTableProofSource as readOwnedSource } from "../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { readFileSync } from "node:fs";
import {
	readScriptDrawings,
	renderServiceLetterTile,
	renderDrawingUse,
} from "../../../../../src/cloudforest/build/content/drawings.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

const RECT_CLASS_LANTERN_METAL_PATTERN =
	/<rect class="lantern-metal" x="([\d.]+)" y="73" width="([\d.]+)"/;

const STROKE_CURRENT_COLOR_LINECAP_PATTERN =
	/stroke="currentColor"|stroke-linecap/;

const SYMBOL_ID_LANTERN_VIEW_BOX_PATTERN =
	/<symbol id="lantern" viewBox="0 0 (\d+) (\d+)">(.*?)<\/symbol>/s;

const MARKUP_PATTERN = /\{\{\w+\}\}/;

const ELLIPSE_CLASS_LANTERN_SHADE_PATTERN =
	/<ellipse class="lantern-shade" cx="([\d.]+)" cy="[\d.]+" rx="([\d.]+)"/;

it("escapes a service letter before placing it in the tile", () => {
	assert.ok(renderServiceLetterTile("<").includes("&lt;</text>"));
});

it("hands the script the six figures of the end by their names, as their files stand with the places left to fill", () => {
	const drawings = readScriptDrawings();

	assert.deepEqual(Object.keys(drawings).sort(calculateTextOrder), [
		"place-animal",
		"place-fireflies",
		"place-head",
		"place-star",
		"place-stump",
		"place-use",
	]);
	for (const [name, markup] of Object.entries(drawings)) {
		const written = readFileSync(
			new URL(
				`../../../../../src/cloudforest/assets/drawings/${name}.svg`,
				import.meta.url,
			),
			"utf8",
		);

		assert.equal(markup.trim(), written.trim(), name);
		assert.match(markup, MARKUP_PATTERN, `${name} keeps its places`);
	}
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
			SYMBOL_ID_LANTERN_VIEW_BOX_PATTERN,
		);
		const width = Number(symbol[1]);
		const [, cx, rx] = symbol[3]
			.match(ELLIPSE_CLASS_LANTERN_SHADE_PATTERN)
			.map(Number);
		const base = symbol[3]
			.match(RECT_CLASS_LANTERN_METAL_PATTERN)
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
					`<symbol id="game-icon-${joker}"[^>]*>([\\s\\S]*?)</symbol>`,
				).exec(sprite)?.[1] ?? "";
			assert.ok(symbol, `${joker} is drawn`);
			for (const suit of ["what", "when", "which", "how"])
				assert.match(
					symbol,
					new RegExp(`var\\(--${suit}[,)]`),
					`${joker} carries the ${suit} gem`,
				);
			assert.match(
				symbol,
				STROKE_CURRENT_COLOR_LINECAP_PATTERN,
				`${joker} is drawn in lines`,
			);
		}
	});
}
