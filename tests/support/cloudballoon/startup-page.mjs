// Run the quiz bundle before minification with the built DOM, real part decoding and a fixed random seed.
// The logic probe instruments the notice binding and observes the actual startup promise by its original name.
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { parse } from "acorn";
import { setImmediate } from "node:timers/promises";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";
import { withNoticeBinding } from "../shared/notice-binding.mjs";
import { storeOf } from "../../fixtures/cloudballoon/quiz-fixtures.mjs";

const END_SUMMIT_PATTERN = /^(end|summit)$/;

// Loading every area can take longer under a concurrent unit-suite workload.
const AREA_LOAD_TIMEOUT_MS = 30_000;

function runQuizScript(bundle, sandbox) {
	// Observe the actual startup call's promise without adding a delivered global.
	const script = withNoticeBinding(bundle);
	const tree = parse(script, { ecmaVersion: "latest", sourceType: "script" });
	const wrapper = tree.body.at(-1)?.expression?.callee;
	const call = wrapper?.body?.body?.at(-1);
	const isModule =
		wrapper?.type === "ArrowFunctionExpression" &&
		call?.expression?.callee?.name === "startPage";
	const observed = isModule
		? script.slice(0, call.start) +
			"globalThis.startup = " +
			script.slice(call.start)
		: script;
	const completion = runInNewContext(observed, sandbox);
	return isModule ? sandbox.startup : completion;
}

function bindFixtureDialogs(document) {
	const modals = new Set();
	const query = document.querySelector.bind(document);
	const queryAll = document.querySelectorAll.bind(document);
	for (const dialog of queryAll("dialog")) {
		const showModal = dialog.showModal.bind(dialog);
		const close = dialog.close.bind(dialog);
		dialog.showModal = () => {
			showModal();
			modals.add(dialog);
		};
		dialog.close = () => {
			modals.delete(dialog);
			close();
		};
		dialog.requestClose = () => dialog.fire("cancel");
	}
	document.querySelectorAll = (selector) =>
		selector === "dialog:modal" ? [...modals] : queryAll(selector);
	document.querySelector = (selector) => {
		if (
			selector !==
			"[data-window-open], dialog[open]:not(:modal,.dialog-sheet-reading)"
		)
			return query(selector);
		return (
			query("[data-window-open]") ??
			queryAll("dialog[open]").find(
				(dialog) =>
					!(
						modals.has(dialog) ||
						dialog.classList.contains("dialog-sheet-reading")
					),
			)
		);
	};
	return modals;
}

function bindWorldStyle(document) {
	const world = document.querySelector(".world");
	const properties = new Map(
		(world.getAttribute("style") ?? "")
			.split(";")
			.filter(Boolean)
			.map((declaration) => declaration.split(":").map((part) => part.trim())),
	);
	world.style = {
		setProperty: (name, value) => properties.set(name, String(value)),
		getPropertyValue: (name) => properties.get(name) ?? "",
	};
}

async function pressKey({ document, modals, key, target }) {
	const event = {
		key,
		target,
		defaultPrevented: false,
		preventDefault() {
			this.defaultPrevented = true;
		},
	};
	const focused = document.activeElement;
	const closest = focused?.closest;
	if (focused)
		focused.closest = (selector) =>
			selector === "dialog:modal"
				? [...modals].find((dialog) => dialog.contains(focused))
				: closest.call(focused, selector);
	try {
		for (const listener of document.listeners.get("keydown") ?? [])
			listener(event);
		await setImmediate();
	} finally {
		if (focused) focused.closest = closest;
	}
	return event.defaultPrevented;
}

function controlDecodes(initialDelay) {
	let delay = initialDelay;
	let rejectDecode;
	let nextDecode;
	function readResponse(stream) {
		const response = new Response(stream);
		if (nextDecode) {
			const decode = nextDecode;
			nextDecode = null;
			return { json: () => decode(response) };
		}
		if (!delay) return response;
		delay = false;
		return {
			json: () =>
				new Promise((_, reject) => {
					rejectDecode = reject;
				}),
		};
	}
	return {
		readResponse,
		decodeNext: (decode) => {
			nextDecode = decode;
		},
		failDecode: () => rejectDecode(new Error("planted decode failure")),
	};
}

export function openQuizPage({
	search,
	html,
	bundle,
	loadPart,
	savedAnswers = {},
	delay = false,
	seed = 0,
	quizRows,
}) {
	const document = builtDocument(html);
	const modals = bindFixtureDialogs(document);
	if (quizRows) {
		for (const row of document.querySelectorAll(".quiz-row")) {
			if (!quizRows.includes(row.dataset.area)) row.remove();
		}
	}
	bindWorldStyle(document);
	const { readResponse, decodeNext, failDecode } = controlDecodes(delay);
	const intervals = [];
	const logged = [];
	const scrolls = [];
	const windowObservers = [];
	const requests = [];
	const storage = storeOf(savedAnswers);
	const listeners = new Map();
	let notice = null;
	const window = {
		addEventListener(type, listener) {
			listeners.set(type, [...(listeners.get(type) ?? []), listener]);
		},
		scrollTo(position) {
			scrolls.push(position.top);
		},
		localStorage: storage,
		notices: {
			show(message) {
				notice = message;
			},
			withdraw(owner) {
				if (notice?.owner === owner) notice = null;
			},
		},
	};
	const notifyStorage = () => {
		const subscribers = listeners.get("storage") ?? [];
		for (const listener of subscribers) listener();
		return subscribers.length;
	};
	document.head.appendChild = (tag) => {
		const file = tag.src.split("/").at(-1);
		requests.push(file);
		runInNewContext(loadPart(file, window), { window });
		tag.onload();
	};
	const sandbox = {
		window,
		document,
		location: { search },
		performance: { now: () => 10 },
		structuredClone,
		URL,
		URLSearchParams,
		atob,
		Blob,
		DecompressionStream,
		MutationObserver: class {
			constructor(callback) {
				this.callback = callback;
			}
			observe(_target, options) {
				if (options?.attributeFilter?.includes("data-window-open"))
					windowObservers.push(this.callback);
			}
		},
		Response: readResponse,
		TextEncoder,
		console: { error: (error) => logged.push(error.message) },
		matchMedia: () => ({ matches: true, addEventListener: () => undefined }),
		getComputedStyle: () => ({ getPropertyValue: () => "" }),
		requestAnimationFrame: () => undefined,
		queueMicrotask,
		getSelection: () => "",
		crypto: {
			getRandomValues: (bytes) => bytes.fill(seed),
			subtle: globalThis.crypto.subtle,
		},
		setInterval(callback, duration) {
			intervals.push({ callback, duration });
			return intervals.length;
		},
		clearInterval: () => undefined,
		// The parts loader bounds each script wait; a page of this fixture answers at once, so the bound never fires.
		setTimeout: () => 0,
		clearTimeout: () => undefined,
	};
	const early = document.querySelector("script:not([src]):not([type])");
	assert.ok(early, "the page declares its early script");
	runInNewContext(early.textContent, sandbox);
	const ready = runQuizScript(bundle, sandbox);
	const select = (selector) => document.querySelector(selector);
	const set = select("#dialog-set");
	return {
		document,
		select,
		set,
		start: set.querySelector('[data-do="start"]'),
		get sittingLength() {
			return Number(select(".world").style.getPropertyValue("--steps"));
		},
		ready,
		logged,
		requests,
		intervals,
		scrolls,
		setup: sandbox.setup,
		storage,
		notifyStorage,
		notifyWindowChange: () => {
			for (const observe of windowObservers) observe([]);
		},
		pressKey: (key, target) => pressKey({ document, modals, key, target }),
		notice: () => notice,
		decodeNext,
		retryNotice: async () => {
			const message = notice;
			await message.retry();
			if (notice === message) notice = null;
		},
		failDecode,
	};
}

export async function openArea(page, id) {
	const row = page.document
		.querySelectorAll(".quiz-row")
		.find((button) => button.dataset.area === id);
	assert.ok(row, `home offers ${id}`);
	const loggedBefore = page.logged.length;
	const deadline = performance.now() + AREA_LOAD_TIMEOUT_MS;
	await row.click();
	while (
		page.start.disabled &&
		page.logged.length === loggedBefore &&
		page.notice()?.label !== "notice.questions" &&
		performance.now() < deadline
	)
		await setImmediate();
	assert.equal(
		page.start.disabled,
		false,
		"Setup loaded " +
			id +
			": Start is " +
			(page.start.disabled ? "disabled" : "enabled") +
			"; logged errors: " +
			(page.logged.join(", ") || "none") +
			(page.notice()?.label === "notice.questions"
				? `; ${page.notice().words}`
				: ""),
	);
}

export function lengthChoices(page) {
	const lengths = page.set.querySelector("fieldset.setup-length");
	assert.equal(lengths.hidden, false, "length fieldset is visible");
	return lengths
		.querySelectorAll('input[name="len"]')
		.map((radio) => [Number(radio.value), radio.disabled, radio.checked]);
}

export async function playQuiz(page, length) {
	await page.start.click();
	assert.equal(page.sittingLength, length);
	const ids = [];
	for (let index = 0; index < length; index++) {
		const card = page.select(".question.is-current");
		assert.ok(card?.dataset.question, `question ID at position ${index + 1}`);
		ids.push(card.dataset.question);
		const choices = card.querySelectorAll(".choice");
		await choices[0].click();
		const confirm = card.querySelector(".confirm-two");
		if (!confirm.hidden) {
			await choices[1].click();
			await confirm.click();
		}
		await card.querySelector(".next").click();
	}
	assert.match(page.select(".world").dataset.state, END_SUMMIT_PATTERN);
	return ids;
}
