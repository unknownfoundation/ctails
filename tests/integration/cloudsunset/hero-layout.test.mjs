// The desktop head's title and Next to go share a bottom edge.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const MARGIN_BLOCK_END_VAR_PATTERN =
	/margin-block-end:\s*var\(--head-clearance\)/;

const HERO_TITLE_GRID_AREA_PATTERN =
	/\.hero-title\s*\{[^}]*grid-area:\s*title[^}]*\}/;

const ALIGN_SELF_END_PATTERN = /align-self:\s*end/;

it("the title ends at the same lower inset as the deadline panel", () => {
	const css = readFileSync(
		new URL("../../../dist/cloudsunset/cloudsunset.css", import.meta.url),
		"utf8",
	);
	const desktopTitle = css.match(HERO_TITLE_GRID_AREA_PATTERN)?.[0] ?? "";
	assert.match(desktopTitle, ALIGN_SELF_END_PATTERN);
	assert.match(desktopTitle, MARGIN_BLOCK_END_VAR_PATTERN);
});
