import assert from "node:assert/strict";
import { it } from "node:test";
import { bindNotices } from "../../../../src/shared/windows/bind-notices.mjs";

const noticeElement = () => {
	const attributes = new Map();
	return Object.assign(new EventTarget(), {
		attributes,
		dataset: {},
		textContent: "",
		setAttribute: (name, value) => attributes.set(name, value),
		removeAttribute: (name) => attributes.delete(name),
	});
};

const openNoticePanel = () => {
	const words = noticeElement();
	const [retry, close, acknowledge, alert, status] = Array.from(
		{ length: 5 },
		noticeElement,
	);
	close.parentElement = noticeElement();
	const buttons = [retry, close, acknowledge];
	const frames = [];
	let open = false;
	let onPlateResize;
	const plate = Object.assign(noticeElement(), {
		offsetHeight: 40,
		matches: (selector) => selector === ":popover-open" && open,
		querySelector: () => words,
		querySelectorAll: (selector) =>
			selector.endsWith(":not([hidden])")
				? buttons.filter((button) => !button.hidden)
				: buttons,
		contains: (node) => buttons.includes(node),
		showPopover: () => {
			open = true;
		},
		hidePopover: () => {
			open = false;
		},
	});
	const body = {};
	const host = {
		parentElement: body,
		querySelector: () => plate,
		querySelectorAll: () => [alert, status],
		contains: (node) => plate.contains(node),
	};
	class ResizeObserver {
		constructor(resize) {
			onPlateResize = resize;
		}
		observe(plateToObserve) {
			assert.ok(plateToObserve === plate);
		}
	}
	const view = Object.assign(new EventTarget(), {
		ResizeObserver,
		getComputedStyle: () => ({ bottom: "8px" }),
		requestAnimationFrame: (draw) => frames.push(draw),
	});
	const room = new Map();
	const document = Object.assign(new EventTarget(), {
		body,
		defaultView: view,
		getElementById: () => host,
		documentElement: {
			style: {
				setProperty: (name, value) => room.set(name, value),
				removeProperty: (name) => room.delete(name),
			},
		},
	});
	const drawFrame = () => {
		for (const draw of frames.splice(0)) draw();
	};
	return {
		words,
		plate,
		retry,
		close,
		acknowledge,
		alert,
		status,
		document,
		drawFrame,
		room,
		resizeNotice: () => onPlateResize(),
		resizeViewport: () => view.dispatchEvent(new Event("resize")),
	};
};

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
		retry: async () => {},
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
	notices.show({ ...info, words: "The next player" });
	assert.equal(document.activeElement, acknowledge);
	notices.show({ ...info, words: "Next turn" });
	drawFrame();
	drawFrame();
	notices.show({ ...info, words: "Next turn" });
	assert.equal(status.textContent, "Next turn");
	acknowledge.dispatchEvent(new Event("click"));
	assert.equal(document.activeElement, opener);
	assert.equal(plate.inert, true);
	assert.equal(plate.attributes.has("data-enter"), false);
	assert.equal(plate.attributes.has("data-leave"), true);
	plate.dispatchEvent(new Event("animationend"));
	assert.equal(plate.matches(":popover-open"), false);
	assert.equal(room.has("--notice-room"), false);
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
		retry: async () => {},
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
	const error = {
		owner: "load",
		words: "Try again",
		retry: () => {
			attempts.push("retry");
			return completion.promise;
		},
	};
	notices.show({ owner: "table", words: "First turn" });
	notices.show(error);
	retry.dispatchEvent(new Event("click"));
	assert.equal(retry.attributes.get("aria-disabled"), "true");
	notices.show(error);
	retry.dispatchEvent(new Event("click"));
	assert.deepEqual(attempts, ["retry"]);
	completion.resolve();
	await completion.promise;
	assert.equal(words.textContent, "First turn");
	assert.deepEqual(notices.controls(), [acknowledge]);
});

it("announces a failed retry again and leaves its retry available", async (test) => {
	const { document, retry, alert, drawFrame } = openNoticePanel();
	const notices = bindNotices(document);
	const failure = new Error("Network unavailable");
	const warn = test.mock.method(console, "error", () => {});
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
		notices.show({ ...replacement, retry: async () => {} });
		assert.equal(retry.attributes.has("aria-disabled"), false);
		completion.resolve();
		await completion.promise;
		assert.equal(words.textContent, replacement.words);
		assert.ok(notices.controls().includes(retry));
	});
}
