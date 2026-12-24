import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { buildSpecimens } from "../../../../shared/ui-catalogue/build-specimens.mjs";

it("draws the renderer's states and gives sample links inert addresses", () => {
	const sources = buildSourceFileReader();
	const rows = buildSpecimens({
		product: "cloudsoup",
		read: (path) => sources.read(path, "utf8"),
		embedAsset: () => "data:image/svg+xml;base64,AA==",
	});
	const choice = rows.find(({ name }) => name === "Choice");
	assert.match(
		choice.states.find(({ name }) => name === "Right").markup,
		/data-state="right"/,
	);
	assert.match(
		choice.states.find(({ name }) => name === "Focus").markup,
		/catalogue-focus/,
	);
	const markup = rows
		.flatMap(({ states }) => states.map((state) => state.markup))
		.join("");
	assert.doesNotMatch(markup, /<a\b[^>]*href="https?:/);
	assert.match(markup, /<dialog class="dialog-sheet/);
	assert.match(markup, /class="page-notice/);
	const notice = rows.find(({ name }) => name === "Notice");
	assert.match(
		notice.states.find(({ name }) => name === "Entering").markup,
		/data-enter/,
	);
	assert.match(
		notice.states.find(({ name }) => name === "Leaving").markup,
		/data-leave/,
	);
	const links = rows.find(({ name }) => name === "Source links");
	assert.equal(
		links.states.find(({ name }) => name === "Wrapped selection").behavior,
		"selection",
	);
});
