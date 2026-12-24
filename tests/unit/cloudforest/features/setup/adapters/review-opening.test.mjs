// The review fields and opening marker belong to their own page elements.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindReviewBlurListener,
	readReviewNameField,
	readReviewNameHolder,
	readSetupHeading,
	writeOpeningTableRelease,
} from "../../../../../../src/cloudforest/features/setup/adapters/review-opening.mjs";
import { readSelectedGame } from "../../../../../../src/cloudforest/features/setup/adapters/setup-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

it("reads the review dialog's game, sample name field and focus holder", () => {
	const page = builtDocument(`
		<section id="setup" data-game="flash">
			<h2 id="setup-heading">Choose a game</h2>
			<textarea class="name-in"></textarea>
		</section>
		<dialog id="set" data-game="collect">
			<h2 id="set-heading">Set the table</h2>
			<span class="name-field" id="sample"><textarea class="name-in" id="player-name-1"></textarea></span>
			<span class="name-field"><textarea class="name-in" id="player-name-2"></textarea></span>
		</dialog>
	`);
	const dialog = page.getElementById("set");
	const field = readReviewNameField(dialog, (selector, scope) =>
		scope.querySelector(selector),
	);

	assert.equal(readSelectedGame(dialog), "collect");
	assert.equal(readSetupHeading(page).textContent, "Choose a game");
	assert.equal(field.id, "player-name-1");
	assert.equal(readReviewNameHolder(field).id, "sample");
});

it("clears the sample focus mark on the first blur only", () => {
	const page = builtDocument('<span class="name-field is-focus"></span>');
	const holder = page.querySelector(".name-field");
	const field = new EventTarget();

	bindReviewBlurListener(field, () => holder.classList.remove("is-focus"));
	field.dispatchEvent(new Event("input"));
	assert.equal(holder.classList.contains("is-focus"), true);
	field.dispatchEvent(new Event("blur"));
	assert.equal(holder.classList.contains("is-focus"), false);
	holder.classList.add("is-focus");
	field.dispatchEvent(new Event("blur"));
	assert.equal(holder.classList.contains("is-focus"), true);
});

it("releases the early-opening marker from the document root", () => {
	const page = builtDocument(
		'<html data-opening-table lang="en"><body></body></html>',
	);
	const root = page.documentElement;

	assert.equal(root.hasAttribute("data-opening-table"), true);
	writeOpeningTableRelease(page);

	assert.equal(root.hasAttribute("data-opening-table"), false);
	assert.equal(root.getAttribute("lang"), "en");
});
