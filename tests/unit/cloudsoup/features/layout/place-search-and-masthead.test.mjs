import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyMastheadPlacement,
	applySearchPlacement,
} from "../../../../../src/cloudsoup/features/layout/place-search-and-masthead.mjs";
import { buildSearchPlacement } from "../../../../../src/cloudsoup/features/search/search.mjs";
import { buildMastheadPlacement } from "../../../../../src/cloudsoup/features/masthead/masthead.mjs";

const container = () => {
	const children = [];
	const node = {
		children,
		get firstChild() {
			return children[0] ?? null;
		},
		appendChild: (child) => node.insertBefore(child, null),
		insertBefore(child, before) {
			const peers = child.parentNode?.children;
			if (peers) peers.splice(peers.indexOf(child), 1);
			children.splice(
				before ? children.indexOf(before) : children.length,
				0,
				child,
			);
			child.parentNode = node;
		},
	};
	return node;
};

const setup = () => {
	const app = container(),
		main = container(),
		search = container();
	const phoneMastheadSlot = container(),
		sideMastheadSlot = container(),
		slot = container();
	const drawer = {},
		drop = {},
		mastheadElement = {};
	app.appendChild(drawer);
	search.appendChild(drop);
	slot.appendChild(search);
	sideMastheadSlot.appendChild(mastheadElement);
	const page = {
		app,
		drawer,
		drop,
		main,
		mastheadElement,
		phoneMastheadSlot,
		search,
		sideMastheadSlot,
		slot,
	};
	return {
		...page,
		view: { ...buildSearchPlacement(page), ...buildMastheadPlacement(page) },
	};
};

it("moves the same results between the wide column and narrow search", () => {
	const { drop, main, search, view } = setup();
	applySearchPlacement(false, view);
	assert.equal(drop.parentNode, main);
	applySearchPlacement(true, view);
	assert.equal(drop.parentNode, search);
	applySearchPlacement(false, view);
	assert.equal(drop.parentNode, main);
});

it("returns the masthead to the first position of the desktop slot after narrow placement", () => {
	const { mastheadElement, phoneMastheadSlot, sideMastheadSlot, view } =
		setup();
	const next = {};
	sideMastheadSlot.appendChild(next);
	applyMastheadPlacement(true, view);
	assert.equal(mastheadElement.parentNode, phoneMastheadSlot);
	applyMastheadPlacement(false, view);
	assert.deepEqual(sideMastheadSlot.children, [mastheadElement, next]);
});

it("places the phone search ahead of the drawer and returns it to its wide slot", () => {
	const { app, drawer, search, slot, view } = setup();
	applyMastheadPlacement(true, view);
	assert.deepEqual(app.children, [search, drawer]);
	applyMastheadPlacement(false, view);
	assert.equal(search.parentNode, slot);
});
