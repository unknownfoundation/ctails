// Exercise the bundled dispatcher with the family map and made product bindings.
import { resolveSourceUrl } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";

const sharedRoot = new URL("../../../src/shared/", import.meta.url);
const source = readFileSync(
	resolveSourceUrl(new URL("interaction/keyboard.mjs", sharedRoot)),
	"utf8",
).replace(/^export /gm, "");
const { keys: pageKeys } = JSON.parse(
	readFileSync(resolveSourceUrl(new URL("config/keyboard.json", sharedRoot))),
);

function dispatcher() {
	const document = new EventTarget();
	const outside = { closest: () => null };
	const calls = [];
	const bindings = [
		{ keys: ["x"], action: "first" },
		{ keys: ["x"], action: "second" },
		{ keys: ["Escape", " "], action: "collision" },
	];
	document.activeElement = outside;
	document.querySelectorAll = () => [];
	const register = runInNewContext(
		source +
			"\nbindKeyboard(PAGE_KEYBOARD, KEYBOARD);\n({ onKey, onPageLayer, onPageMainAction, findMainAction })",
		{
			document,
			PAGE_KEYBOARD: pageKeys,
			KEYBOARD: bindings,
		},
	);
	for (const action of ["first", "second", "collision"])
		register.onKey(action, () => calls.push(action));
	register.onPageLayer(() => {
		calls.push("close layer");
		return true;
	});
	register.onPageMainAction(() => () => calls.push("main action"));

	function press(key, properties = {}) {
		const event = new Event("keydown", { cancelable: true });
		Object.defineProperties(event, {
			key: { value: key },
			target: { value: outside, configurable: true },
		});
		for (const [name, value] of Object.entries(properties))
			Object.defineProperty(event, name, { value });
		return document.dispatchEvent(event);
	}
	return { calls, press, register };
}

describe("Family keyboard dispatcher", () => {
	it("SF.04 keeps the shared keyboard map under consts and refuses the former path", () => {
		assert.equal(
			existsSync(resolveSourceUrl(new URL("keyboard.json", sharedRoot))),
			false,
			"the former shared keyboard path is present",
		);
		assert.equal(
			existsSync(resolveSourceUrl(new URL("config/keyboard.json", sharedRoot))),
			true,
			"the shared keyboard map is missing from consts",
		);
	});

	it("N106 runs ordinary product bindings in order and reserves Escape and Space for the family", () => {
		const { calls, press } = dispatcher();
		assert.equal(press("x"), true);
		assert.equal(press("Escape"), false);
		assert.equal(press(" "), false);
		for (const control of [
			"input",
			"textarea",
			"select",
			"[contenteditable]",
			"a[href]",
			"button",
			"summary",
		]) {
			const target = {
				closest: (selector) =>
					selector.split(",").includes(control) ? target : null,
			};
			assert.equal(
				press(" ", { target }),
				true,
				control + " keeps native Space",
			);
		}
		assert.deepEqual(calls, ["first", "second", "close layer", "main action"]);
	});

	it("R09 leaves composing and modified keystrokes to the field or browser", () => {
		const { calls, press } = dispatcher();
		const field = { closest: () => field };
		for (const modifier of ["isComposing", "altKey", "ctrlKey", "metaKey"]) {
			for (const key of ["x", "Escape", " "]) {
				assert.equal(
					press(key, { target: field, [modifier]: true }),
					true,
					modifier + " " + key,
				);
			}
		}
		assert.deepEqual(calls, []);
		press("x");
		assert.deepEqual(calls, ["first", "second"]);
	});

	for (const [label, disabled, native, allowed, expected] of [
		[
			"presses the visible Next even after a hidden marked action",
			false,
			false,
			false,
			["Next"],
		],
		["leaves a disabled visible main action alone", true, false, true, []],
		["leaves Space on a focused native Back button", false, true, true, []],
	]) {
		it("N114 Space " + label, () => {
			const { calls, press, register } = dispatcher();
			const control = (label, visible, disabled) => ({
				matches: (selector) => disabled && selector.includes(":disabled"),
				checkVisibility: ({ visibilityProperty }) =>
					visibilityProperty && visible,
				click: () => calls.push(label),
			});
			const back = control("Back", true, false);
			const hidden = control("Hidden main action", false, false);
			const next = control("Next", true, disabled);
			const scope = {
				querySelectorAll: (selector) =>
					selector === "[data-page-main]"
						? [hidden, next]
						: [back, hidden, next],
			};
			register.onPageMainAction(() => register.findMainAction(scope));
			const target = {
				closest: (selector) =>
					native && selector.split(",").includes("button") ? back : null,
			};

			assert.equal(press(" ", { target }), allowed);
			assert.deepEqual(calls, expected);
			assert.equal(press(" ", { repeat: true }), true);
			assert.equal(press(" ", { shiftKey: true }), true);
			assert.deepEqual(calls, expected);
		});
	}
});
