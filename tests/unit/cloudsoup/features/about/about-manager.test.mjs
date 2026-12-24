import assert from "node:assert/strict";
import { it } from "node:test";
import { bindAboutSheet } from "../../../../../src/cloudsoup/features/about/about-manager.mjs";

const setup = () => {
	const heading = {};
	const effects = [];
	let open;
	let close;
	let isOpen = false;
	const sheet = bindAboutSheet(
		{
			bind(onOpen, onClose) {
				open = () => {
					isOpen = true;
					onOpen();
				};
				close = () => {
					isOpen = false;
					onClose();
				};
				return open;
			},
			isOpen: () => isOpen,
			close: () => close(),
			readTarget: (id) => (id === "about-heading" ? heading : null),
			scrollToTarget: (target) => effects.push(["scroll", target]),
			paintOpen: (shouldOpen) => effects.push(["paint", shouldOpen]),
			paintOpenerVisible: () => effects.push("show opener"),
		},
		() => effects.push("opening intent"),
	);
	return { sheet, effects, heading, open, close };
};

it("shows the opener when the sheet binds", () => {
	assert.deepEqual(setup().effects, ["show opener"]);
});

it("runs the opening intent before painting the root", () => {
	const { open, effects } = setup();
	open();
	assert.deepEqual(effects.slice(1), ["opening intent", ["paint", true]]);
});

it("removes the painted state when the sheet closes", () => {
	const { open, close, sheet, effects } = setup();
	open();
	close();
	assert.equal(sheet.isOpen(), false);
	assert.deepEqual(effects.at(-1), ["paint", false]);
});

it("opens and centers the heading addressed within the sheet", () => {
	const { effects, sheet, heading } = setup();
	sheet.showFromAddress("#about-heading", false);
	assert.equal(sheet.isOpen(), true);
	assert.deepEqual(effects.at(-1), ["scroll", heading]);
});

it("keeps the sheet closed on an unrelated fragment", () => {
	const { sheet } = setup();
	sheet.showFromAddress("#section", false);
	assert.equal(sheet.isOpen(), false);
});

it("opens an explicitly requested sheet without scrolling to an unrelated fragment", () => {
	const { sheet, effects } = setup();
	sheet.showFromAddress("#section", true);
	assert.equal(sheet.isOpen(), true);
	assert.deepEqual(effects, ["show opener", "opening intent", ["paint", true]]);
});

it("closes the open sheet on request", () => {
	const { open, sheet, effects } = setup();
	open();
	sheet.hide();
	assert.equal(sheet.isOpen(), false);
	assert.deepEqual(effects.at(-1), ["paint", false]);
});
