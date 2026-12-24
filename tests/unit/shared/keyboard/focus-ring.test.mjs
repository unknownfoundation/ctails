import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyFocusReturn,
	bindFocusRing,
} from "../../../../src/shared/keyboard/focus-ring.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

it("restores quiet focus after a pointer press between two keyboard returns", (test) => {
	const document = new EventTarget();
	installBrowserGlobals(test, { document });
	bindFocusRing();
	const opener = Object.assign(new EventTarget(), {
		ownerDocument: document,
		isConnected: true,
		attributes: new Set(),
		toggleAttribute(name, on) {
			if (on) this.attributes.add(name);
			else this.attributes.delete(name);
		},
		removeAttribute(name) {
			this.attributes.delete(name);
		},
		focus(options) {
			this.preventScroll = options.preventScroll;
		},
	});
	const marker = "data-quiet-focus";
	for (const [input, quiet] of [
		["keydown", false],
		["pointerdown", true],
		["keydown", false],
	]) {
		document.dispatchEvent(new Event(input));
		applyFocusReturn(opener);
		assert.equal(opener.attributes.has(marker), quiet, `${input} restoration`);
		assert.equal(opener.preventScroll, true);
		opener.dispatchEvent(new Event("blur"));
		assert.equal(opener.attributes.has(marker), false, `${input} after blur`);
	}
});

it("leaves absent, detached and body targets alone", (test) => {
	const document = {};
	const focusable = () =>
		Object.assign(new EventTarget(), {
			ownerDocument: document,
			isConnected: true,
			focus: test.mock.fn(),
			toggleAttribute: () => undefined,
		});
	const body = focusable();
	document.body = body;
	const detached = focusable();
	detached.isConnected = false;
	const connected = focusable();
	installBrowserGlobals(test, { document });

	for (const target of [undefined, body, detached]) {
		assert.doesNotThrow(() => applyFocusReturn(target));
	}
	assert.equal(body.focus.mock.callCount(), 0);
	assert.equal(detached.focus.mock.callCount(), 0);
	applyFocusReturn(connected);
	assert.equal(connected.focus.mock.callCount(), 1);
});
