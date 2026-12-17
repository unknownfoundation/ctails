// Run the quiz bundle before minification with the built DOM, real part decoding and a fixed random seed.
// The logic probe instruments the notice binding and observes the actual startup promise by its original name.
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { parse } from "acorn";
import { setImmediate } from "node:timers/promises";
import { builtDocument } from "../tests-lib/built-document.mjs";
import { withNoticeBinding } from "../tests-lib/notice-binding.mjs";
import { storeOf } from "./fixtures.mjs";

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

export function openQuizPage({
	search,
	html,
	bundle,
	loadPart,
	savedAnswers = {},
	delay = false,
	seed = 0,
}) {
	const document = builtDocument(html);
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
	const logged = [];
	const requests = [];
	const storage = storeOf(savedAnswers);
	const listeners = new Map();
	let notice = null;
	const window = {
		addEventListener(type, listener) {
			listeners.set(type, [...(listeners.get(type) ?? []), listener]);
		},
		scrollTo() {},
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
			observe() {}
		},
		Response: readResponse,
		TextEncoder,
		console: { error: (error) => logged.push(error.message) },
		matchMedia: () => ({ matches: true, addEventListener() {} }),
		getComputedStyle: () => ({ getPropertyValue: () => "" }),
		requestAnimationFrame() {},
		queueMicrotask,
		getSelection: () => "",
		crypto: {
			getRandomValues: (bytes) => bytes.fill(seed),
			subtle: globalThis.crypto.subtle,
		},
		setInterval: () => 1,
		clearInterval() {},
	};
	const early = document.querySelector("script:not([src]):not([type])");
	assert.ok(early, "the page declares its early script");
	runInNewContext(early.textContent, sandbox);
	const ready = runQuizScript(bundle, sandbox);
	const select = (selector) => document.querySelector(selector);
	const set = select("#d-set");
	return {
		document,
		select,
		set,
		start: set.querySelector('[data-do="start"]'),
		ready,
		logged,
		requests,
		storage,
		notifyStorage,
		notice: () => notice,
		decodeNext: (decode) => {
			nextDecode = decode;
		},
		retryNotice: async () => {
			const message = notice;
			await message.retry();
			if (notice === message) notice = null;
		},
		failDecode: () => rejectDecode(new Error("planted decode failure")),
	};
}

export async function openArea(page, id) {
	const row = page.document
		.querySelectorAll(".qz")
		.find((button) => button.dataset.area === id);
	assert.ok(row, "home offers " + id);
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
				? "; " + page.notice().words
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
	assert.equal(Number(page.select(".world").dataset.steps), length);
	const ids = [];
	for (let index = 0; index < length; index++) {
		const card = page.select(".question.is-current");
		assert.ok(card?.dataset.question, "question ID at position " + (index + 1));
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
	assert.match(page.select(".world").dataset.state, /^(end|summit)$/);
	return ids;
}
