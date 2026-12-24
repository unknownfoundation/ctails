// Opening, closing and moving focus keep the setup controls in order.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hidePortraitChoices,
	hideSetupDialog,
	showNextNameFocus,
	showSetupDialog,
	showSetupPortraitChoices,
} from "../../../../../../src/cloudforest/features/setup/adapters/setup-dialog-effects.mjs";
import {
	bindKeyAction,
	bindKeyboard,
} from "../../../../../../src/shared/keyboard/keyboard.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const FOLLOWING = 4;

const selectAll = (selector, scope) => scope.querySelectorAll(selector);

it("unhides the setup dialog before opening it and closes it before hiding it", () => {
	const calls = [];
	const dialog = {
		hidden: true,
		open: false,
		showModal() {
			calls.push(["open", this.hidden]);
			this.open = true;
		},
		close() {
			calls.push(["close", this.hidden]);
			this.open = false;
		},
	};

	showSetupDialog(dialog);
	assert.equal(dialog.open, true);
	assert.equal(dialog.hidden, false);
	hideSetupDialog(dialog);

	assert.equal(dialog.open, false);
	assert.equal(dialog.hidden, true);
	assert.deepEqual(calls, [
		["open", false],
		["close", false],
	]);
});

it("mounts and shows portrait choices at the opener before focusing the selected portrait", () => {
	const page = builtDocument(`
		<ul><li id="player"><button id="opener" aria-expanded="false">Portrait</button></li></ul>
		<div id="choices" hidden>
			<button aria-pressed="false">Fox</button>
			<button aria-pressed="true">Hare</button>
		</div>
	`);
	const opener = page.getElementById("opener");
	const choices = page.getElementById("choices");
	const selected = choices.querySelector('[aria-pressed="true"]');
	const moves = [];

	selected.focus = () =>
		moves.push([
			choices.parentElement.id,
			choices.hidden,
			opener.getAttribute("aria-expanded"),
		]);
	showSetupPortraitChoices(choices, opener);

	assert.deepEqual(moves, [["player", false, "true"]]);
	hidePortraitChoices(choices, opener);
	assert.equal(choices.hidden, true);
	assert.equal(opener.getAttribute("aria-expanded"), "false");
});

const enter = (target, key = "Enter") => {
	const event = Object.assign(new Event("keydown", { cancelable: true }), {
		key,
	});

	return Object.defineProperty(event, "target", { value: target });
};

it("Enter moves to the next visible name, then to the first available control after the row", () => {
	const page = builtDocument(`
		<dialog open>
			<button id="earlier">Earlier</button>
			<ul>
				<li><textarea id="first" class="name-in"></textarea></li>
				<li><textarea class="name-in" hidden></textarea></li>
				<li id="last-row">
					<textarea id="last" class="name-in"></textarea>
					<button id="draw-name">Draw another name</button>
				</li>
			</ul>
			<button disabled>Unavailable</button>
			<a href="index.html" id="next">Next</a>
		</dialog>
	`);
	const dialog = page.querySelector("dialog");
	const first = page.getElementById("first");
	const last = page.getElementById("last");
	const earlier = page.getElementById("earlier");

	for (const control of dialog.querySelectorAll("textarea, button, a"))
		control.getClientRects = () => (control.hidden ? [] : [{}]);
	page.getElementById("last-row").compareDocumentPosition = (control) =>
		control === earlier ? 0 : FOLLOWING;
	first.focus();

	const nextName = enter(first);
	showNextNameFocus({
		dialog,
		selectElements: selectAll,
		event: nextName,
		following: FOLLOWING,
	});
	assert.equal(nextName.defaultPrevented, true);
	assert.equal(page.activeElement, last);

	const nextControl = enter(last);
	showNextNameFocus({
		dialog,
		selectElements: selectAll,
		event: nextControl,
		following: FOLLOWING,
	});
	assert.equal(nextControl.defaultPrevented, true);
	assert.equal(page.activeElement.id, "next");
});

it("leaves other keys and an outside name field to their existing handlers", (test) => {
	const page = builtDocument(`
		<textarea id="outside" class="name-in"></textarea>
		<dialog open>
			<textarea id="inside" class="name-in"></textarea>
			<button id="next">Next</button>
		</dialog>
	`);
	const dialog = page.querySelector("dialog");
	const inside = page.getElementById("inside");
	const otherKey = enter(inside, "Escape");
	const outside = enter(page.getElementById("outside"));

	inside.focus();
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	bindKeyboard([], [{ keys: ["Enter"], action: "nextField" }], () =>
		bindKeyAction("nextField", (event) =>
			showNextNameFocus({
				dialog,
				selectElements: selectAll,
				event,
				following: FOLLOWING,
			}),
		),
	);
	for (const listener of page.listeners.get("keydown")) listener(otherKey);
	showNextNameFocus({
		dialog,
		selectElements: selectAll,
		event: outside,
		following: FOLLOWING,
	});

	assert.equal(otherKey.defaultPrevented, false);
	assert.equal(outside.defaultPrevented, false);
	assert.equal(page.activeElement, inside);
});
