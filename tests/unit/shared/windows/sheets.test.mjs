import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAboutBody } from "../../../../src/shared/windows/render-about-body.mjs";
import {
	renderReadingSheet,
	renderConfirmationSheet,
} from "../../../../src/shared/windows/sheet.mjs";
import { aboutWords, readFamilyWordLabel } from "../read-family-words.mjs";
import { listElements, readTextContent } from "../read-family-markup.mjs";

it("FR.25 puts About in the reading shell with trailing Close and the product’s own storage text", () => {
	const label = readFamilyWordLabel;
	const body = renderAboutBody({
		about: aboutWords,
		product: "cloudforest",
		label,
		privacy: "<p>Answers stay in this browser.</p>",
		facts: "<p>AWS references</p>",
		credits: "<p>Product credits</p>",
		maker: "<p>Maker link</p>",
	});
	const html = renderReadingSheet({
		id: "about",
		heading: label("about.foot.button"),
		close: label("common.close"),
		body,
	});
	const [dialog] = listElements(html, "dialog");
	assert.equal(dialog.attributes["aria-labelledby"], "about-heading");
	assert.equal(listElements(html, "header").length, 0);
	assert.equal(readTextContent(listElements(html, "h2")[0]), "About this page");
	assert.equal(
		readTextContent(listElements(html, "footer")[0]).trim(),
		"Close",
	);
	assert.deepEqual(listElements(html, "h3").map(readTextContent), [
		"What this is",
		"Where the facts come from",
		"Privacy",
		"Unofficial",
		"Licences and credits",
		"Who makes it",
	]);
	assert.match(html, /Answers stay in this browser/);
	assert.match(html, /data-notice="unofficial"/);
});

it("F4 keeps the product’s marked description in the first shared About section", () => {
	const description =
		'<p data-field="cloudsoup/index.json#tagline">AWS service reference</p>';
	const html = renderAboutBody({
		about: aboutWords,
		product: "cloudsoup",
		label: readFamilyWordLabel,
		description,
		maker: "<p>Maker link</p>",
	});
	assert.ok(
		listElements(html, "section")[0].children.some(
			(node) =>
				node.attributes?.["data-field"] === "cloudsoup/index.json#tagline",
		),
	);
});

it("F4 names a confirmation by its question and consequence and puts the quiet safe action first", () => {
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
	assert.match(buttons[0].attributes.class, /\bquiet-button\b/);
	assert.equal(buttons[0].attributes["data-do"], "keep");
	assert.equal(buttons[1].attributes["data-do"], "end");
});

it("keeps one readable About dialog in flow before scripts start and names its sections", () => {
	const label = readFamilyWordLabel;
	const body = renderAboutBody({
		id: "about",
		about: aboutWords,
		product: "cloudsunset",
		label,
		maker: "<p>Maker</p>",
	});
	const html = renderReadingSheet({
		id: "about",
		heading: label("about.foot.button"),
		close: label("common.close"),
		body,
		initiallyOpen: true,
	});
	assert.equal(listElements(html, "dialog").length, 1);
	assert.ok(Object.hasOwn(listElements(html, "dialog")[0].attributes, "open"));
	const facts = listElements(html, "section").find(
		(section) => section.attributes["data-part"] === "facts",
	);
	assert.equal(facts?.attributes["aria-labelledby"], "about-facts-heading");
	assert.ok(
		listElements(html, "h3").some(
			(heading) => heading.attributes.id === "about-facts-heading",
		),
	);
	assert.match(
		readTextContent(facts),
		/an entry links its page where it is known/,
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
