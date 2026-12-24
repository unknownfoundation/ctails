import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderConfirmationSheet,
	renderReadingSheet,
	renderRuledSheetActions,
} from "../../../../src/shared/windows/sheet.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

const QUIET_BUTTON_PATTERN = /\bquiet-button\b/;

const ANSWERS_STAY_THIS_BROWSER_PATTERN = /Answers stay in this browser/;

it("names a confirmation by its question and consequence and puts the quiet safe action first", () => {
	const html = renderConfirmationSheet({
		id: "leave",
		question: "Leave the game?",
		consequence: "The current game ends.",
		safe: { action: "keep", label: "Keep playing" },
		commit: { action: "end", label: "End game" },
	});
	const [dialog] = listElements(html, "dialog");
	assert.equal(dialog.attributes["aria-labelledby"], "leave-heading");
	assert.equal(dialog.attributes["aria-describedby"], "leave-consequence");
	assert.equal(readTextContent(listElements(html, "h2")[0]), "Leave the game?");
	assert.equal(
		readTextContent(listElements(html, "p")[0]),
		"The current game ends.",
	);
	const buttons = listElements(html, "button");
	assert.deepEqual(buttons.map(readTextContent), ["Keep playing", "End game"]);
	assert.match(buttons[0].attributes.class, QUIET_BUTTON_PATTERN);
	assert.equal(buttons[0].attributes["data-do"], "keep");
	assert.equal(buttons[1].attributes["data-do"], "end");
});

it("wraps a ruled action row in the requested tag with natural sizing", () => {
	const button = "<button>Close</button>";
	assert.equal(
		renderRuledSheetActions(button, { tag: "footer", compactActions: true }),
		'<footer class="dialog-sheet-foot"><div class="dialog-sheet-actions dialog-sheet-actions-natural"><button>Close</button></div></footer>',
	);
});

it("keeps a confirmation announced as an alert dialog when requested", () => {
	const html = renderConfirmationSheet({
		id: "leave",
		question: "Leave the game?",
		consequence: "The game ends.",
		urgent: true,
		safe: { action: "keep", label: "Keep" },
		commit: { action: "end", label: "Leave" },
	});
	assert.equal(listElements(html, "dialog")[0].attributes.role, "alertdialog");
	assert.ok(
		Object.hasOwn(listElements(html, "button")[0].attributes, "autofocus"),
	);
});

it("gives the reading sheet its heading, supplied body and trailing Close", () => {
	const html = renderReadingSheet({
		id: "about",
		heading: "About this page",
		close: "Close",
		body: "<p>Answers stay in this browser.</p>",
	});
	const [dialog] = listElements(html, "dialog");
	assert.equal(dialog.attributes["aria-labelledby"], "about-heading");
	assert.equal(listElements(html, "header").length, 0);
	assert.equal(readTextContent(listElements(html, "h2")[0]), "About this page");
	assert.equal(
		readTextContent(listElements(html, "footer")[0]).trim(),
		"Close",
	);
	assert.match(html, ANSWERS_STAY_THIS_BROWSER_PATTERN);
});

it("keeps one readable dialog open before scripts start", () => {
	const html = renderReadingSheet({
		id: "about",
		heading: "About this page",
		close: "Close",
		body: "<p>Sources</p>",
		initiallyOpen: true,
	});
	assert.equal(listElements(html, "dialog").length, 1);
	assert.ok(Object.hasOwn(listElements(html, "dialog")[0].attributes, "open"));
});
