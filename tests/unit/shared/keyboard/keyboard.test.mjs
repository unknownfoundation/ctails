import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

const missingActionPattern = /missing-action/;

const pageKeys = [
	{ keys: ["Escape"], action: "closeTopLayer" },
	{ keys: [" "], action: "pressMainAction" },
];

const openKeyboard = async (test) => {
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
	installBrowserGlobals(test, { document });
	const entry = new URL(
		"../../../../src/shared/keyboard/keyboard.mjs",
		import.meta.url,
	);
	entry.searchParams.set("case", test.name);
	const keyboard = await import(entry.href);
	for (const action of ["first", "second", "collision"])
		keyboard.bindKeyAction(action, () => calls.push(action));
	keyboard.bindPageLayerCloser(() => {
		calls.push("close layer");
		return true;
	});
	keyboard.bindPageMainAction(() => () => calls.push("main action"));

	const press = (key, properties = {}) => {
		const event = new Event("keydown", { cancelable: true });
		Object.defineProperties(event, {
			key: { value: key },
			target: { value: outside, configurable: true },
		});
		for (const [name, value] of Object.entries(properties))
			Object.defineProperty(event, name, { value });
		return document.dispatchEvent(event);
	};
	return { bindings, calls, document, keyboard, press };
};

const bindTestKeyboard = async (test) => {
	const page = await openKeyboard(test);
	page.keyboard.bindKeyboard(pageKeys, page.bindings);
	return page;
};

describe("Family keyboard dispatcher", () => {
	it("runs ordinary product bindings in order and reserves Escape and Space for the family", async (test) => {
		const { calls, press } = await bindTestKeyboard(test);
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
				`${control} keeps native Space`,
			);
		}
		assert.deepEqual(calls, ["first", "second", "close layer", "main action"]);
	});

	it("leaves composing and modified keystrokes to the field or browser", async (test) => {
		const { calls, press } = await bindTestKeyboard(test);
		const field = { closest: () => field };
		for (const modifier of ["isComposing", "altKey", "ctrlKey", "metaKey"]) {
			for (const key of ["x", "Escape", " "]) {
				assert.equal(
					press(key, { target: field, [modifier]: true }),
					true,
					`${modifier} ${key}`,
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
		it(`Space ${label}`, async (test) => {
			const { calls, press, keyboard } = await bindTestKeyboard(test);
			const control = (controlLabel, visible, isDisabled) => ({
				matches: (selector) => isDisabled && selector.includes(":disabled"),
				checkVisibility: ({ visibilityProperty }) =>
					visibilityProperty && visible,
				click: () => calls.push(controlLabel),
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
			keyboard.bindPageMainAction(() => keyboard.findVisibleMainAction(scope));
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

it("Escape inside the active modal prevents the default and requests its close", async (test) => {
	const { calls, document, press } = await bindTestKeyboard(test);
	const modal = {
		contains: (control) => control === document.activeElement,
		requestClose: () => calls.push("close modal"),
	};
	document.activeElement = { closest: () => modal };

	assert.equal(press("Escape"), false);
	assert.deepEqual(calls, ["close modal"]);
});

it("uses the last open modal when the focused control is outside it", async (test) => {
	const { calls, document, press } = await bindTestKeyboard(test);
	const action = {
		matches: () => false,
		checkVisibility: () => true,
		click: () => calls.push("modal action"),
	};
	document.querySelectorAll = () => [
		{ querySelectorAll: () => [] },
		{ querySelectorAll: () => [action] },
	];
	assert.equal(press(" "), false);
	assert.deepEqual(calls, ["modal action"]);
});

it("reports every input and lets a Tab focus observer consume Tab", async (test) => {
	const { calls, keyboard, press } = await bindTestKeyboard(test);
	keyboard.bindKeyboardInput((event) => calls.push(`input ${event.key}`));
	keyboard.bindKeyboardFocus((event) => {
		calls.push("focus Tab");
		event.preventDefault();
	});

	assert.equal(press("Tab"), false);
	assert.equal(press("x"), true);
	assert.deepEqual(calls, [
		"input Tab",
		"focus Tab",
		"input x",
		"first",
		"second",
	]);
});

it("registers supplied product actions before dispatching their bindings", async (test) => {
	const { calls, keyboard, press } = await openKeyboard(test);
	keyboard.bindKeyboard(pageKeys, [{ keys: ["g"], action: "guide" }], () => {
		keyboard.bindKeyAction("guide", () => calls.push("guide"));
	});

	assert.equal(press("g"), true);
	assert.deepEqual(calls, ["guide"]);
});

it("refuses an unknown family keyboard action when binding the keys", async (test) => {
	const { keyboard, press, calls } = await openKeyboard(test);
	assert.throws(
		() =>
			keyboard.bindKeyboard(
				[{ keys: ["Escape"], action: "missing-action" }],
				[],
			),
		missingActionPattern,
	);
	assert.equal(press("Escape"), true);
	assert.deepEqual(calls, []);
});

it("Space leaves a reading page to scroll and presses the next visible quiz action after release", async (test) => {
	const { calls, document, keyboard, press } = await bindTestKeyboard(test);
	keyboard.bindPageMainAction(() => undefined);
	assert.equal(press(" "), true);
	assert.deepEqual(calls, []);

	const next = {
		matches: () => false,
		checkVisibility: () => true,
		click: () => calls.push("Next"),
	};
	const choose = {
		matches: () => false,
		checkVisibility: () => true,
		click: () => {
			calls.push("Choose");
			current = next;
		},
	};
	let current = choose;
	keyboard.bindPageMainAction(() => current);
	assert.equal(press(" "), false);
	assert.equal(press(" ", { repeat: true }), true);
	document.dispatchEvent(new Event("keyup"));
	assert.equal(press(" "), false);
	assert.deepEqual(calls, ["Choose", "Next"]);
});
