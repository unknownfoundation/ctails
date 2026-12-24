import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindQuizAbout,
	openAbout,
} from "../../../../../../src/cloudballoon/features/quiz/managers/about.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import { dialogState } from "../../../../../../src/cloudballoon/features/quiz/managers/dialog-state.mjs";

it("sets the open reading as the blocking dialog and clears ownership when it closes", (test) => {
	const calls = [];
	const trigger = { addEventListener: () => undefined, matches: () => false };
	const heading = {
		focus() {
			calls.push("focus heading");
		},
	};
	const dialog = {
		open: false,
		querySelector: (selector) => (selector === "h2" ? heading : trigger),
		showModal() {
			this.open = true;
		},
		addEventListener(type, handler) {
			this[`${type}Listener`] = handler;
		},
		close() {
			this.open = false;
			this.closeListener();
		},
	};
	const document = supplyQuizDocument(test, {
		nodes: { "#dialog-about": dialog, ".about-open": trigger },
		documentElement: { classList: { add: (name) => calls.push(name) } },
	});
	Object.assign(trigger, {
		ownerDocument: document,
		toggleAttribute: () => undefined,
		focus: () => undefined,
		removeAttribute: () => undefined,
	});
	const home = {
		ownerDocument: document,
		toggleAttribute: () => undefined,
		matches: () => false,
		focus: () => undefined,
		setAttribute: () => undefined,
		addEventListener: () => undefined,
		removeAttribute: () => undefined,
	};
	bindQuizAbout();
	openAbout(home);
	assert.equal(document.querySelector("#dialog-about").open, true);
	assert.equal(dialogState.dialog, dialog);
	assert.deepEqual(calls, ["controls-ready", "focus heading"]);
	dialog.close();
	assert.equal(dialogState.dialog, null);
});
