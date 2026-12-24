// A window of Soup paints the palette's shadow token, not a copy of its colour: the stylesheet's last word on the family
// window's shadow is the token itself, and no product gives the window a colour of its own beside it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { DIST } from "../../support/cloudsoup/page-records.mjs";

const SHEET_SHADOW_COLOUR_PATTERN = /--sheet-shadow-colour/;

const WINDOW_SHADOW = "--sheet-shadow";

const PALETTE_SHADOW = "var(--shadow)";

const readStyleToken = () =>
	readFileSync(`${DIST}cloudsoup/cloudsoup.css`, "utf8");

// every value the stylesheet gives the window's shadow, in the order of the cascade
const windowShadows = (text) =>
	[...text.matchAll(new RegExp(`${WINDOW_SHADOW}:\\s*([^;}]+)`, "g"))].map(
		([, value]) => value.trim(),
	);

describe("the shadow of a window of Soup", () => {
	it("is the palette’s shadow token, the last word of the cascade", () => {
		const declarations = windowShadows(readStyleToken());
		assert.ok(
			declarations.length >= 1,
			"the stylesheet gives the window no shadow",
		);
		assert.ok(
			declarations.at(-1).endsWith(PALETTE_SHADOW),
			declarations.at(-1),
		);
	});

	it("has no colour of its own beside the palette’s token", () => {
		assert.doesNotMatch(readStyleToken(), SHEET_SHADOW_COLOUR_PATTERN);
	});
});
