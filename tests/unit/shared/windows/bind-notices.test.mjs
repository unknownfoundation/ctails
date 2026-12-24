import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindNotices } from "../../../../src/shared/windows/bind-notices.mjs";

import { openNoticePanel } from "../../../fixtures/shared/notice-panel.mjs";

it("an error keeps visual and spoken priority until dismissal restores the queued notice and outside focus", () => {
	const panel = openNoticePanel();
	const {
		plate,
		retry,
		close,
		acknowledge,
		alert,
		status,
		document,
		drawFrame,
		words,
		room,
	} = panel;
	const notices = bindNotices(document);
	const opener = {
		focus() {
			document.activeElement = opener;
		},
	};
	document.dispatchEvent(
		Object.defineProperty(new Event("focusin"), "target", { value: opener }),
	);
	const info = { owner: "table", words: "First turn" };
	notices.show(info);
	document.activeElement = acknowledge;
	notices.show({
		owner: "load",
		words: "Could not load",
		retry: () => Promise.resolve(),
	});
	notices.show({ ...info, words: "Next turn" });
	assert.equal(document.activeElement, opener);
	assert.equal(words.textContent, "Could not load");
	assert.equal(plate.dataset.kind, "error");
	assert.equal(plate.inert, false);
	assert.equal(plate.attributes.has("data-enter"), true);
	assert.deepEqual(notices.controls(), [retry, close]);
	assert.equal(room.has("--notice-room"), true);
	drawFrame();
	drawFrame();
	assert.deepEqual(
		[alert.textContent, status.textContent],
		["Could not load", ""],
	);

	document.activeElement = close;
	close.dispatchEvent(new Event("click"));
	assert.equal(document.activeElement, opener);
	assert.equal(words.textContent, "Next turn");
	assert.equal(plate.dataset.kind, "info");
	assert.deepEqual(notices.controls(), [acknowledge]);
	drawFrame();
	drawFrame();
	assert.deepEqual([alert.textContent, status.textContent], ["", "Next turn"]);
	document.activeElement = acknowledge;
	acknowledge.dispatchEvent(new Event("click"));
	assert.equal(document.activeElement, opener);
	assert.equal(plate.inert, true);
	assert.equal(plate.attributes.has("data-enter"), false);
	assert.equal(plate.attributes.has("data-leave"), true);
	plate.dispatchEvent(new Event("animationend"));
	assert.equal(plate.matches(":popover-open"), false);
	assert.equal(room.has("--notice-room"), false);
});

it("replaces a notice from the same owner without losing the focused action", () => {
	const { document, acknowledge, status, drawFrame, words } = openNoticePanel();
	const notices = bindNotices(document);
	notices.show({ owner: "table", words: "Next turn" });
	drawFrame();
	drawFrame();
	assert.equal(status.textContent, "Next turn");
	document.activeElement = acknowledge;
	notices.show({ owner: "table", words: "The next player" });
	assert.equal(words.textContent, "The next player");
	drawFrame();
	drawFrame();
	assert.equal(status.textContent, "The next player");
	assert.equal(document.activeElement, acknowledge);
	notices.show({ owner: "table", words: "Next turn" });
	drawFrame();
	drawFrame();
	notices.show({ owner: "table", words: "Next turn" });
	assert.equal(status.textContent, "Next turn");
});

it("keeps a displayed notice available when it moves into and out of a native modal", async () => {
	const panel = openNoticePanel();
	const { document, host, plate } = panel;
	const notices = bindNotices(document);
	const modal = {
		localName: "dialog",
		matches: (selector) => selector === ":modal",
		append(child) {
			child.parentElement = modal;
		},
	};
	const toggle = (target, newState) => {
		const event = new Event("beforetoggle");
		Object.defineProperties(event, {
			target: { value: target },
			newState: { value: newState },
		});
		document.dispatchEvent(event);
	};

	notices.show({ owner: "storage", words: "Progress stays in this visit." });
	assert.equal(host.parentElement, document.body);
	assert.equal(plate.matches(":popover-open"), true);
	toggle({ ...modal, localName: "details" }, "open");
	await Promise.resolve();
	assert.equal(host.parentElement, document.body);
	toggle(modal, "open");
	await Promise.resolve();
	assert.equal(host.parentElement, modal);
	assert.equal(plate.matches(":popover-open"), true);
	toggle(modal, "closed");
	await Promise.resolve();
	assert.equal(host.parentElement, document.body);
	assert.equal(plate.matches(":popover-open"), true);
	toggle(modal, "open");
	notices.show({
		owner: "storage",
		words: "This visit still has your progress.",
	});
	assert.equal(host.parentElement, modal);
	await Promise.resolve();
});

it("updates the reserved room on notice and viewport resizing", () => {
	const { document, plate, room, resizeNotice, resizeViewport } =
		openNoticePanel();
	const notices = bindNotices(document);
	notices.show({ owner: "table", words: "First turn" });
	plate.offsetHeight = 75;
	assert.doesNotThrow(resizeNotice);
	assert.equal(room.get("--notice-room"), "calc(83px + var(--notice-offset))");
	plate.offsetHeight = 90;
	resizeViewport();
	assert.equal(room.get("--notice-room"), "calc(98px + var(--notice-offset))");
});

it("withdraws only the requested owner's notice, including while an error is showing", () => {
	const { document, acknowledge, retry, close, plate, words } =
		openNoticePanel();
	const notices = bindNotices(document);
	const information = { owner: "table", words: "First turn" };
	const error = {
		owner: "load",
		words: "Could not load",
		retry: () => Promise.resolve(),
	};

	notices.show(information);
	assert.doesNotThrow(() => notices.withdraw("other"));
	assert.deepEqual(notices.controls(), [acknowledge]);
	notices.withdraw("table");
	assert.deepEqual(notices.controls(), []);
	assert.equal(plate.attributes.has("data-leave"), true);
	notices.show(error);
	assert.equal(plate.attributes.has("data-leave"), false);
	assert.equal(plate.inert, false);
	assert.doesNotThrow(() => notices.withdraw("other"));
	notices.show(information);
	notices.withdraw("table");
	assert.equal(words.textContent, "Could not load");
	assert.deepEqual(notices.controls(), [retry, close]);
	notices.withdraw("load");
	assert.deepEqual(notices.controls(), []);
});

it("keeps a pending retry unique and restores the queued notice after success", async () => {
	const { document, retry, acknowledge, words } = openNoticePanel();
	const notices = bindNotices(document);
	const completion = Promise.withResolvers();
	const attempts = [];
	const content = [];
	const error = {
		owner: "load",
		words: "Try again",
		retry: () => {
			attempts.push("retry");
			return completion.promise.then(() => content.push("Loaded reference"));
		},
	};
	notices.show({ owner: "table", words: "First turn" });
	notices.show(error);
	retry.dispatchEvent(new Event("click"));
	assert.equal(retry.attributes.get("aria-disabled"), "true");
	notices.show(error);
	retry.dispatchEvent(new Event("click"));
	assert.deepEqual(attempts, ["retry"]);
	assert.deepEqual(content, []);
	completion.resolve();
	await setImmediate();
	assert.deepEqual(content, ["Loaded reference"]);
	assert.equal(words.textContent, "First turn");
	assert.deepEqual(notices.controls(), [acknowledge]);
});

it("announces a failed retry again and leaves its retry available", async (test) => {
	const { document, retry, alert, drawFrame } = openNoticePanel();
	const notices = bindNotices(document);
	const failure = new Error("Network unavailable");
	const warn = test.mock.method(console, "error", () => undefined);
	notices.show({
		owner: "load",
		words: "Try again",
		retry: () => Promise.reject(failure),
	});
	drawFrame();
	drawFrame();
	assert.equal(alert.textContent, "Try again");
	retry.dispatchEvent(new Event("click"));
	await Promise.resolve();
	assert.equal(alert.textContent, "");
	assert.equal(retry.attributes.has("aria-disabled"), false);
	assert.equal(warn.mock.calls[0].arguments[0], failure);
	drawFrame();
	drawFrame();
	assert.equal(alert.textContent, "Try again");
});

it("announces a failed retry although its notice was closed while the retry was pending", async (test) => {
	const { document, retry, close, alert, drawFrame } = openNoticePanel();
	const notices = bindNotices(document);
	const completion = Promise.withResolvers();
	const warn = test.mock.method(console, "error", () => undefined);
	notices.show({
		owner: "load",
		words: "Try again",
		retry: () => completion.promise,
	});
	retry.dispatchEvent(new Event("click"));
	close.dispatchEvent(new Event("click"));
	completion.reject(new Error("Network unavailable"));
	await setImmediate();
	drawFrame();
	drawFrame();
	assert.equal(alert.textContent, "Try again");
	assert.equal(warn.mock.calls.length, 1);
	assert.deepEqual(notices.controls(), []);
});

it("tells whether a notice of an owner is still queued or showing", () => {
	const { document, close } = openNoticePanel();
	const notices = bindNotices(document);
	assert.equal(notices.hasNoticeFrom("load"), false);
	notices.show({
		owner: "load",
		words: "Try again",
		retry: () => Promise.resolve(),
	});
	notices.show({ owner: "table", words: "First turn" });
	assert.equal(notices.hasNoticeFrom("load"), true);
	assert.equal(notices.hasNoticeFrom("table"), true);
	assert.equal(notices.hasNoticeFrom("other"), false);
	close.dispatchEvent(new Event("click"));
	assert.equal(notices.hasNoticeFrom("load"), false);
	notices.withdraw("table");
	assert.equal(notices.hasNoticeFrom("table"), false);
});

it("returns focus to the page heading when the opener has left the page", () => {
	const { document, acknowledge } = openNoticePanel();
	const attributes = new Map();
	const heading = {
		hasAttribute: (name) => attributes.has(name),
		setAttribute: (name, value) => attributes.set(name, value),
		focus() {
			document.activeElement = heading;
		},
	};
	document.querySelector = (selector) => (selector === "h1" ? heading : null);
	const notices = bindNotices(document);
	const opener = {
		isConnected: false,
		focus() {
			assert.fail("an opener that left the page cannot take focus");
		},
	};
	document.dispatchEvent(
		Object.defineProperty(new Event("focusin"), "target", { value: opener }),
	);
	notices.show({ owner: "table", words: "First turn" });
	document.activeElement = acknowledge;
	acknowledge.dispatchEvent(new Event("click"));
	assert.equal(document.activeElement, heading);
	assert.equal(attributes.get("tabindex"), "-1");
});

for (const replacement of [
	{ owner: "other", words: "Try again" },
	{ owner: "load", words: "Still unavailable" },
]) {
	it(`keeps a newer error from the same retry sequence when ${replacement.owner} says "${replacement.words}"`, async () => {
		const { document, retry, words } = openNoticePanel();
		const notices = bindNotices(document);
		const completion = Promise.withResolvers();
		notices.show({
			owner: "load",
			words: "Try again",
			retry: () => completion.promise,
		});
		retry.dispatchEvent(new Event("click"));
		notices.show({ ...replacement, retry: () => Promise.resolve() });
		assert.equal(retry.attributes.has("aria-disabled"), false);
		completion.resolve();
		await completion.promise;
		assert.equal(words.textContent, replacement.words);
		assert.ok(notices.controls().includes(retry));
	});
}
