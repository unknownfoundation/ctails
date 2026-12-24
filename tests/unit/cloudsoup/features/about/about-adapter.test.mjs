import assert from "node:assert/strict";
import { it } from "node:test";
import { buildAboutSheetControls } from "../../../../../src/cloudsoup/features/about/about-adapter.mjs";

it("returns only addresses inside the sheet", () => {
	const section = {};
	const inside = {};
	const sheet = { contains: (target) => target === inside };
	const targets = { section, about: inside };
	const page = {
		findElement: (selector) => (selector === "#about" ? sheet : {}),
		pageDocument: { getElementById: (id) => targets[id] ?? null },
	};
	const about = buildAboutSheetControls(page);
	assert.equal(about.readTarget("section"), null);
	assert.equal(about.readTarget("about"), inside);
	assert.equal(about.readTarget("no-target"), null);
});

it("closes the open sheet for an address without taking focus back to its opener", async () => {
	const closers = [];
	const focused = [];
	let isOpen = false;
	const dialog = {
		get open() {
			return isOpen;
		},
		querySelector: (selector) =>
			selector === "h2"
				? { focus: () => focused.push("heading") }
				: { addEventListener: () => undefined },
		addEventListener: (type, listener) => {
			if (type === "close") closers.push(listener);
		},
		showModal() {
			isOpen = true;
		},
		close() {
			isOpen = false;
			queueMicrotask(() => {
				for (const listener of closers) listener();
			});
		},
	};
	const trigger = {
		addEventListener: () => undefined,
		focus: () => focused.push("opener"),
	};
	const about = buildAboutSheetControls(
		{ findElement: () => dialog, pageDocument: {} },
		trigger,
	);
	const open = about.bind(
		() => undefined,
		() => undefined,
	);
	open();
	assert.equal(dialog.open, true);
	about.hide();
	await Promise.resolve();
	assert.equal(dialog.open, false);
	assert.deepEqual(focused, ["heading"]);
});
