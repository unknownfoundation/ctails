// Pin visibility rules in the shipped CSS. The address suite measures native boxes and hit targets.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { builtDocument } from "../../support/built-document.mjs";

const built = new URL("../../../dist/cloudforest/", import.meta.url);
const read = (file) =>
	readFileSync(findScriptAddress(new URL(file, built)), "utf8");
const CSS = ["cloudforest.css", "components.css", "screens.css", "table.css"];
const HIDDEN =
	/(?:visibility\s*:\s*hidden|display\s*:\s*none|opacity\s*:\s*0\s*[;}])/;
const OFF_SCREEN = /(?:translate|transform)[^;}]*\b\d{3,}vh/;

function rules() {
	const css = CSS.map(read)
		.join("\n")
		.replace(/\/\*[\s\S]*?\*\//g, "");
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(
		([, selector, body]) =>
			selector
				.split(",")
				.map((selector) => ({ selector: selector.trim(), body: body.trim() })),
	);
}

function matching(selector, declaration) {
	return rules().filter(
		(rule) => selector.test(rule.selector) && declaration.test(rule.body),
	);
}

describe("Visibility at the Forest page boundary", () => {
	it("gives each seat its own grid area", () => {
		const seats = matching(/\.seat\[data-at=/, /grid-area:/);
		assert.equal(seats.length, 4);
		assert.equal(new Set(seats.map((rule) => rule.body)).size, 4);
		assert.deepEqual(matching(/\.seat\[data-at\]$/, /grid-area:/), []);
	});

	it("keeps the acting card available to the pointer", () => {
		assert.deepEqual(
			matching(/\.hand.*\.pick$/, /pointer-events\s*:\s*none/),
			[],
		);
		assert.ok(
			matching(/^\.pick$/, /(?:^|;)\s*min-block-size:\s*var\(--target\)/)
				.length > 0,
		);
	});

	it("ships one native rung progress control in each seat slot", () => {
		const slots = read("parts/table.js");
		assert.equal((slots.match(/<progress /g) ?? []).length, 4);
		assert.doesNotMatch(slots, /class=\\"ladders/);
	});

	it("wraps the service name at spaces and never truncates it", () => {
		assert.deepEqual(
			matching(
				/\.table.*\.service-name$/,
				/overflow-wrap:\s*anywhere|white-space:\s*nowrap/,
			),
			[],
		);
		assert.deepEqual(
			matching(
				/service-(?:name|word)|\.named-service/,
				/text-overflow\s*:\s*ellipsis/,
			),
			[],
		);
	});

	it("leaves an unavailable deck hidden", () => {
		assert.deepEqual(
			matching(/\.deck\[hidden\]/, /display:\s*(block|grid|flex)/),
			[],
		);
	});

	it("keeps the acting hand in its grid row on a phone", () => {
		assert.deepEqual(
			matching(/\.seat\.is-turn$|\.seat\.is-turn.*\.hand$/, OFF_SCREEN),
			[],
		);
		assert.equal(
			matching(/^\.table$/, /"centre centre" "me me" "o1 o1"/).length,
			1,
		);
	});

	it("shares the table grid across games", () => {
		assert.deepEqual(matching(/^\.table\[data-game=/, /grid-template/), []);
	});

	it("leaves every rules page main readable", () => {
		for (const file of [
			"rules-last-card.html",
			"rules-ladder.html",
			"rules-collect.html",
			"rules-flash.html",
		]) {
			const document = builtDocument(read(file));
			assert.ok(document.querySelector("main")?.textContent.trim(), file);
		}
		assert.deepEqual(matching(/\bmain$|main\.deck-page$/, HIDDEN), []);
	});

	it("puts Start in the action footer without a viewport offset", () => {
		const document = builtDocument(read("index.html"));
		const actions = document.querySelector("#set > footer").children;
		assert.equal(actions.at(-1).id, "start");
		assert.equal(actions.at(-1).localName, "button");
		assert.equal(actions.at(-1).getAttribute("type"), "button");
		assert.deepEqual(matching(/#start$/, OFF_SCREEN), []);
	});

	it("puts the visible phone portrait beside its place details", () => {
		assert.deepEqual(matching(/\.end-portrait$/, HIDDEN), []);
		assert.equal(
			matching(/^\.end-figure$/, /grid-row:\s*1;[^}]*grid-column:\s*1/).length,
			1,
		);
		assert.equal(
			matching(/^\.end-seat-details$/, /grid-column:\s*2/).length,
			1,
		);
	});

	it("uses the family backdrop veil", () => {
		const backdrops = matching(/\.dialog-sheet::backdrop$/, /background/);
		assert.equal(backdrops.length, 1);
		assert.match(backdrops[0].body, /background:\s*var\(--sheet-veil\)/);
	});

	it("ships no style for the retired game or placed parts", () => {
		assert.deepEqual(matching(/\bdiagram\b|\[data-by=/, /./), []);
	});

	it("keeps the action label without an instruction repeating it", () => {
		const document = builtDocument(read("index.html"));
		assert.doesNotMatch(
			document.querySelector("main").textContent,
			/Press Start to start/i,
		);
	});

	it("keeps a scriptless document visible", () => {
		assert.deepEqual(matching(/^body$|^html$/, HIDDEN), []);
		const document = builtDocument(read("index.html"));
		assert.ok(document.querySelector("dialog#about[open]")?.textContent.trim());
	});
});
