import assert from "node:assert/strict";
import { it } from "node:test";
import { bindBowlLetters } from "../../../../../../src/cloudsoup/features/masthead/bowl-letters-manager.mjs";
import { buildBowlLettersControls } from "../../../../../../src/cloudsoup/features/masthead/masthead-adapter.mjs";
import { paintBowlLetters } from "../../../../../../src/cloudsoup/features/masthead/views/bowl-letters-view.mjs";
import { mountReference } from "../../../../../fixtures/cloudsoup/mount-reference.mjs";

const drawBowl = (document, names, bounds) => {
	const masthead = document.getElementById("mast");
	let letters;
	const { onLettersEnd } = buildBowlLettersControls(masthead, {});
	bindBowlLetters(
		{
			logo: {},
			readNames: () => names.join(" "),
			readWidth: () => bounds.width,
			readBounds: () => bounds,
			hasLetters: () => Boolean(letters),
			onPress: (paint) => paint(),
			onLettersEnd,
			readDelayMilliseconds: () => 0,
			schedule: () => undefined,
		},
		(model) => {
			letters = paintBowlLetters({
				pageDocument: document,
				masthead,
				...model,
			});
			return letters;
		},
	);
	assert.equal(masthead.querySelector(".soup-bits"), letters);
	return { masthead, letters };
};

it("draws the supplied work's names and the four physical bounds as CSS variables", (context) => {
	const { document } = mountReference(context);
	const originalCreate = document.createElement;
	const properties = new Map();
	document.createElement = (tag) => {
		const node = originalCreate(tag);
		if (tag === "span")
			node.style.setProperty = (name, value) => properties.set(name, value);
		return node;
	};
	const { letters } = drawBowl(document, ["S3", "EBS"], {
		left: 7,
		top: 2,
		width: 72,
		height: 71,
	});
	assert.equal(letters.getAttribute("aria-hidden"), "true");
	assert.deepEqual(
		letters.children.map((letter) => [letter.tagName, letter.textContent]),
		[
			["b", "S3"],
			["b", "EBS"],
		],
	);
	assert.deepEqual(
		[...properties],
		[
			["--bowl-left", "7px"],
			["--bowl-top", "2px"],
			["--bowl-width", "72px"],
			["--bowl-height", "71px"],
		],
	);
});

it("removes the transient letters after the last letter settles", (context) => {
	const { document } = mountReference(context);
	const { masthead, letters } = drawBowl(document, ["S3", "EBS"], {
		left: 7,
		top: 2,
		width: 72,
		height: 71,
	});
	letters.lastChild.emit("animationend");
	assert.equal(masthead.querySelector(".soup-bits"), null);
});
