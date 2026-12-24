// Pin visibility rules in the shipped CSS. The address suite measures native boxes and hit targets.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";

const rules = () => {
	const css = CSS.map(read)
		.join("\n")
		.replace(/\/\*[\s\S]*?\*\//g, "");
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(
		([, selector, body]) =>
			selector.split(",").map((targetSelector) => ({
				selector: targetSelector.trim(),
				body: body.trim(),
			})),
	);
};

const matching = (selector, declaration) => {
	return rules().filter(
		(rule) => selector.test(rule.selector) && declaration.test(rule.body),
	);
};

const registerGivesSeatOwnGridAreaCases = () => {
	it("gives each seat its own grid area", () => {
		const seats = matching(
			new RegExp(SEAT_DATA_PATTERN),
			new RegExp(GRID_AREA_PATTERN),
		);
		assert.equal(seats.length, 4);
		assert.equal(new Set(seats.map((rule) => rule.body)).size, 4);
		assert.deepEqual(
			matching(new RegExp(SEAT_DATA_EXPRESSION), new RegExp(GRID_AREA_PATTERN)),
			[],
		);
	});

	it("keeps the acting card available to the pointer", () => {
		assert.deepEqual(
			matching(
				new RegExp(HAND_PICK_PATTERN),
				new RegExp(POINTER_EVENTS_NONE_PATTERN),
			),
			[],
		);
		assert.ok(
			matching(new RegExp(PICK_PATTERN), new RegExp(MIN_BLOCK_SIZE_VAR_PATTERN))
				.length > 0,
		);
	});

	it("ships one native rung progress control in each seat slot", () => {
		const slots = read("parts/table.js");
		assert.equal((slots.match(/<progress /g) ?? []).length, 4);
		assert.doesNotMatch(slots, CLASS_LADDERS_PATTERN);
	});

	it("wraps the service name at spaces and never truncates it", () => {
		assert.deepEqual(
			matching(
				new RegExp(TABLE_SERVICE_NAME_PATTERN),
				new RegExp(OVERFLOW_WRAP_ANYWHERE_WHITE_PATTERN),
			),
			[],
		);
		assert.deepEqual(
			matching(
				new RegExp(SERVICE_NAME_WORD_NAMED_PATTERN),
				new RegExp(TEXT_OVERFLOW_ELLIPSIS_PATTERN),
			),
			[],
		);
	});

	it("leaves an unavailable deck hidden", () => {
		assert.deepEqual(
			matching(
				new RegExp(DECK_HIDDEN_PATTERN),
				new RegExp(DISPLAY_BLOCK_GRID_FLEX_PATTERN),
			),
			[],
		);
	});

	it("keeps the acting hand in its grid row on a phone", () => {
		assert.deepEqual(
			matching(new RegExp(SEAT_TURN_HAND_PATTERN), OFF_SCREEN),
			[],
		);
		assert.equal(
			matching(new RegExp(TABLE_PATTERN), new RegExp(CENTRE_ME_O1_PATTERN))
				.length,
			1,
		);
	});

	it("shares the table grid across games", () => {
		assert.deepEqual(
			matching(
				new RegExp(TABLE_DATA_GAME_PATTERN),
				new RegExp(GRID_TEMPLATE_PATTERN),
			),
			[],
		);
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
		assert.deepEqual(matching(new RegExp(MAIN_DECK_PAGE_PATTERN), HIDDEN), []);
	});
};

const registerPutsStartActionFooterWithoutCases = () => {
	it("puts Start in the action footer without a viewport offset", () => {
		const document = builtDocument(read("index.html"));
		const actions = document.querySelector("#set > footer").children;
		assert.equal(actions.at(-1).id, "start");
		assert.equal(actions.at(-1).localName, "button");
		assert.equal(actions.at(-1).getAttribute("type"), "button");
		assert.deepEqual(matching(new RegExp(START_PATTERN), OFF_SCREEN), []);
	});

	it("puts the visible phone portrait beside its place details", () => {
		assert.deepEqual(matching(new RegExp(END_PORTRAIT_PATTERN), HIDDEN), []);
		assert.equal(
			matching(
				new RegExp(END_FIGURE_PATTERN),
				new RegExp(GRID_ROW_COLUMN_PATTERN),
			).length,
			1,
		);
		assert.equal(
			matching(
				new RegExp(END_SEAT_DETAILS_PATTERN),
				new RegExp(GRID_COLUMN_PATTERN),
			).length,
			1,
		);
	});

	it("uses the family backdrop veil", () => {
		const backdrops = matching(
			new RegExp(DIALOG_SHEET_BACKDROP_PATTERN),
			new RegExp(BACKGROUND_PATTERN),
		);
		assert.equal(backdrops.length, 1);
		assert.match(backdrops[0].body, BACKGROUND_VAR_SHEET_VEIL_PATTERN);
	});

	it("ships no style for the retired game or placed parts", () => {
		assert.deepEqual(
			matching(
				new RegExp(DIAGRAM_DATA_PATTERN),
				new RegExp(MATCHING_TEXT_PATTERN),
			),
			[],
		);
	});

	it("keeps the action label without an instruction repeating it", () => {
		const document = builtDocument(read("index.html"));
		assert.doesNotMatch(
			document.querySelector("main").textContent,
			PRESS_START_START_PATTERN,
		);
	});

	it("keeps a scriptless document visible", () => {
		assert.deepEqual(matching(new RegExp(BODY_PATTERN), HIDDEN), []);
		const document = builtDocument(read("index.html"));
		assert.ok(document.querySelector("dialog#about[open]")?.textContent.trim());
	});
};

const DECK_HIDDEN_PATTERN = /\.deck\[hidden\]/;

const CENTRE_ME_O1_PATTERN = /"centre centre" "me me" "o1 o1"/;

const TABLE_DATA_GAME_PATTERN = /^\.table\[data-game=/;

const GRID_TEMPLATE_PATTERN = /grid-template/;

const SEAT_TURN_HAND_PATTERN = /\.seat\.is-turn$|\.seat\.is-turn.*\.hand$/;

const OVERFLOW_WRAP_ANYWHERE_WHITE_PATTERN =
	/overflow-wrap:\s*anywhere|white-space:\s*nowrap/;

const MAIN_DECK_PAGE_PATTERN = /\bmain$|main\.deck-page$/;

const START_PATTERN = /#start$/;

const END_PORTRAIT_PATTERN = /\.end-portrait$/;

const TABLE_SERVICE_NAME_PATTERN = /\.table.*\.service-name$/;

const CLASS_LADDERS_PATTERN = /class=\\"ladders/;

const SERVICE_NAME_WORD_NAMED_PATTERN = /service-(?:name|word)|\.named-service/;

const TEXT_OVERFLOW_ELLIPSIS_PATTERN = /text-overflow\s*:\s*ellipsis/;

const END_FIGURE_PATTERN = /^\.end-figure$/;

const GRID_ROW_COLUMN_PATTERN = /grid-row:\s*1;[^}]*grid-column:\s*1/;

const END_SEAT_DETAILS_PATTERN = /^\.end-seat-details$/;

const DISPLAY_BLOCK_GRID_FLEX_PATTERN = /display:\s*(block|grid|flex)/;

const DIALOG_SHEET_BACKDROP_PATTERN = /\.dialog-sheet::backdrop$/;

const BACKGROUND_PATTERN = /background/;

const BACKGROUND_VAR_SHEET_VEIL_PATTERN = /background:\s*var\(--sheet-veil\)/;

const DIAGRAM_DATA_PATTERN = /\bdiagram\b|\[data-by=/;

const MATCHING_TEXT_PATTERN = /./;

const PRESS_START_START_PATTERN = /Press Start to start/i;

const BODY_PATTERN = /^body$|^html$/;

const TABLE_PATTERN = /^\.table$/;

const SEAT_DATA_PATTERN = /\.seat\[data-at=/;

const GRID_AREA_PATTERN = /grid-area:/;

const SEAT_DATA_EXPRESSION = /\.seat\[data-at\]$/;

const HAND_PICK_PATTERN = /\.hand.*\.pick$/;

const POINTER_EVENTS_NONE_PATTERN = /pointer-events\s*:\s*none/;

const PICK_PATTERN = /^\.pick$/;

const MIN_BLOCK_SIZE_VAR_PATTERN =
	/(?:^|;)\s*min-block-size:\s*var\(--target\)/;

const GRID_COLUMN_PATTERN = /grid-column:\s*2/;

const built = new URL("../../../dist/cloudforest/", import.meta.url);

const read = (file) =>
	readFileSync(findScriptAddress(new URL(file, built)), "utf8");

const CSS = ["cloudforest.css", "components.css", "screens.css", "table.css"];

const HIDDEN =
	/(?:visibility\s*:\s*hidden|display\s*:\s*none|opacity\s*:\s*0\s*[;}])/;

const OFF_SCREEN = /(?:translate|transform)[^;}]*\b\d{3,}vh/;

describe("Visibility at the Forest page boundary", () => {
	registerGivesSeatOwnGridAreaCases();

	registerPutsStartActionFooterWithoutCases();
});
