// A script-free reading becomes a modal when its real opener is activated.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isOutsideSheet } from "../../../../src/shared/windows/bind-reading-sheet.mjs";

class ReadingSheet extends EventTarget {
	open = true;
	modal = false;
	closed = 0;
	closeButton = new EventTarget();
	heading = {
		focus: () => {
			this.focused = this.heading;
		},
	};

	close() {
		this.open = false;
		this.modal = false;
		this.closed++;
	}
	showModal() {
		assert.equal(this.open, false);
		this.modal = true;
		this.open = true;
	}
	querySelector(selector) {
		return selector === '[data-do="close"]' ? this.closeButton : this.heading;
	}
	getBoundingClientRect() {
		return { left: 20, right: 120, top: 30, bottom: 80 };
	}
}

describe("reading sheet", () => {
	it("ignores the queued startup close, focuses the heading and returns to the opener after dismissal", async () => {
		const { bindReadingSheet } = await import(
			"../../../../src/shared/windows/bind-reading-sheet.mjs"
		);
		const dialog = new ReadingSheet();
		const trigger = new EventTarget();
		let returned = 0;
		trigger.focus = () => {
			returned++;
		};
		bindReadingSheet({ dialog, trigger });
		assert.equal(dialog.open, false);
		trigger.dispatchEvent(new Event("click"));
		dialog.dispatchEvent(new Event("close"));
		assert.equal(dialog.modal, true);
		assert.equal(dialog.focused, dialog.heading);
		assert.equal(returned, 0);
		dialog.closeButton.dispatchEvent(new Event("click"));
		dialog.dispatchEvent(new Event("close"));
		assert.equal(dialog.open, false);
		assert.equal(returned, 1);
	});

	for (const [edge, on, outside] of [
		["left", [20, 55], [19, 55]],
		["right", [120, 55], [121, 55]],
		["top", [70, 30], [70, 29]],
		["bottom", [70, 80], [70, 81]],
	]) {
		it(
			"keeps the " +
				edge +
				" edge inside and a click one pixel beyond it restores the opener once",
			async () => {
				const { bindReadingSheet } = await import(
					"../../../../src/shared/windows/bind-reading-sheet.mjs"
				);
				const dialog = new ReadingSheet();
				const trigger = new EventTarget();
				const restored = [];
				bindReadingSheet({
					dialog,
					trigger,
					focusOpener: (opener) => restored.push(opener),
				});
				trigger.dispatchEvent(new Event("click"));
				const click = (clientX, clientY) =>
					dialog.dispatchEvent(
						Object.assign(new Event("click"), { clientX, clientY }),
					);

				click(...on);
				assert.equal(dialog.open, true);
				assert.equal(dialog.closed, 1);
				click(...outside);
				assert.equal(dialog.open, false);
				assert.equal(dialog.closed, 2);
				// The browser can deliver the queued startup close after both presses.
				dialog.dispatchEvent(new Event("close"));
				assert.deepEqual(restored, []);
				dialog.dispatchEvent(new Event("close"));
				assert.deepEqual(restored, [trigger]);
			},
		);
	}
});

it("opens once for a direct opener and returns focus to that opener on close", async () => {
	const { bindReadingSheet } = await import(
		"../../../../src/shared/windows/bind-reading-sheet.mjs"
	);
	const dialog = new ReadingSheet();
	dialog.open = false;
	const trigger = new EventTarget();
	const opener = new EventTarget();
	const notices = [];
	const show = bindReadingSheet({
		dialog,
		trigger,
		onOpen: () => notices.push("open"),
		onClose: () => notices.push("close"),
		focusOpener: (target) => notices.push(target),
	});

	show(opener);
	show(trigger);
	assert.deepEqual(notices, ["open"]);
	assert.equal(dialog.focused, dialog.heading);
	dialog.closeButton.dispatchEvent(new Event("click"));
	dialog.dispatchEvent(new Event("close"));
	assert.deepEqual(notices, ["open", "close", opener]);
});

it("treats the dialog edge as inside and rejects another target", () => {
	const sheet = {
		getBoundingClientRect: () => ({ left: 20, right: 80, top: 10, bottom: 60 }),
	};
	assert.equal(
		isOutsideSheet({ target: sheet, clientX: 20, clientY: 60 }, sheet),
		false,
	);
	assert.equal(
		isOutsideSheet({ target: sheet, clientX: 19, clientY: 60 }, sheet),
		true,
	);
	assert.equal(
		isOutsideSheet({ target: {}, clientX: 19, clientY: 60 }, sheet),
		false,
	);
});
