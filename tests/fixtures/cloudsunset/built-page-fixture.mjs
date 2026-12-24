// The built Sunset page, its script and the day-dial helpers that the page tests share.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../scripts/shared/delivery/script-addresses.mjs";
import { resolveSourcePath } from "../../../scripts/shared/testing/roots.mjs";
import { builtDocument } from "../shared/built-document.mjs";

const readStubProperty = ({
	key,
	store,
	attributes,
	lists,
	listeners,
	element,
}) => {
	if (store.has(key)) return store.get(key);
	if (key === Symbol.iterator)
		return function* none() {
			yield* [];
		};
	if (key === Symbol.toPrimitive) return () => "";
	if (key === "then") return;
	if (key === "querySelectorAll")
		return (selector) => (lists[selector] ? lists[selector]() : []);
	if (key === "addEventListener")
		return (type, listener) => {
			listeners.set(type, [...(listeners.get(type) ?? []), listener]);
		};
	if (key === "setAttribute")
		return (name, value) => {
			attributes.set(name, String(value));
		};
	if (key === "getAttribute") return (name) => attributes.get(name) ?? null;
	return element();
};

const browserFrameStubs = (frames) => ({
	matchMedia: () => ({ matches: true, addEventListener: () => undefined }),
	getComputedStyle: () => ({
		animationName: "none",
		getPropertyValue: (name) =>
			name === "--condition-register-wide" ? "(min-width: 64rem)" : "",
	}),
	requestAnimationFrame: (frame) => {
		frames.push(frame);
	},
	setTimeout: () => 0,
	clearTimeout: () => undefined,
	IntersectionObserver: class {
		observe = () => undefined;
	},
});

export const APP = fileURLToPath(
	new URL("../../../src/cloudsunset/", import.meta.url),
);

export const BUILT_PAGE = join(APP, "../../dist/cloudsunset/index.html");

export const BUILT_SCRIPT = findScriptAddress(
	join(APP, "../../dist/cloudsunset/sunset.js"),
);

export const BUILT_STYLES = join(APP, "../../dist/cloudsunset/cloudsunset.css");

export const CHECKED_ON = JSON.parse(
	readFileSync(
		resolveSourcePath(join(APP, "../../data/cloudsunset/register/index.json")),
	),
).checkedOn;

export const DAY_MS = 86400000;

export const NOON = "T12:00:00Z";

const WORDS =
	/<script type="application\/json" id="sunset-words">([\s\S]*?)<\/script>/;

const DIAL = /<input type="range" id="([^"]+)"[^>]*\bvalue="(\d+)"/;

const MAX_FRAMES = 20;

export const built = (path) => {
	assert.ok(
		existsSync(path),
		`${path} is not built (node scripts/build/product/product.mjs cloudsunset)`,
	);
	return readFileSync(path, "utf8");
};

export const daysFrom = (start, day) =>
	Math.round((Date.parse(day + NOON) - Date.parse(start + NOON)) / DAY_MS);

// The made browser: every element takes any call and answers with another element, keeps what is set on it and its
// attributes, and lists its listeners; a query for several elements finds none but the ones `lists` names.
export const makeBrowser = ({
	html,
	clock,
	search,
	hash = "",
	arrange = () => ({}),
}) => {
	const words = WORDS.exec(html);
	const dial = DIAL.exec(html);
	assert.ok(words && dial, "the page holds no words for its script or no dial");
	const insides = new WeakMap();
	const created = [];
	const element = (initial = {}) => {
		const store = new Map(Object.entries(initial));
		const attributes = new Map();
		const listeners = new Map();
		const self = new Proxy(
			function made() {
				return this;
			},
			{
				get(_target, key) {
					return readStubProperty({
						key,
						store,
						attributes,
						lists,
						listeners,
						element,
					});
				},
				set(_target, key, value) {
					store.set(key, value);
					return true;
				},
				apply() {
					return element();
				},
			},
		);
		insides.set(self, { store, attributes, listeners });
		return self;
	};
	const lists = {
		"#end-date-set .entry-group": () =>
			JSON.parse(words[1]).groups.map((group) =>
				element({ id: group.id, dataset: {} }),
			),
		"#version-deadlines .entry-group": () => [
			element({ id: "versions-ahead" }),
		],
	};
	const byId = new Map([
		["sunset-words", element({ textContent: words[1] })],
		[dial[1], element({ value: dial[2] })],
	]);
	byId.set("find-input", element({ value: "" }));
	const fixture = arrange({ element, lists, byId });
	const document = element({
		getElementById: (id) => {
			if (!byId.has(id)) byId.set(id, element());
			return byId.get(id);
		},
		createElement: () => {
			const made = element();
			created.push(made);
			return made;
		},
	});
	const frames = [];
	const fixed = Date.parse(clock);
	class ReaderDate extends Date {
		constructor(...given) {
			if (given.length) super(...given);
			else super(fixed);
		}
		static now() {
			return fixed;
		}
	}
	const sandbox = {
		document,
		Date: ReaderDate,
		URL,
		URLSearchParams,
		console,
		location: {
			search,
			hash,
			href: pathToFileURL(BUILT_PAGE).href + search + hash,
		},
		history: { replaceState: () => undefined },
		...browserFrameStubs(frames),
		addEventListener: () => undefined,
		MutationObserver: class {
			observe = () => undefined;
		},
	};
	sandbox.window = sandbox;
	vm.runInNewContext(built(BUILT_SCRIPT), sandbox, { filename: BUILT_SCRIPT });
	for (let n = 0; frames.length && n < MAX_FRAMES; n++) frames.shift()();
	const inside = (el) => insides.get(el);
	return {
		fixture,
		start: JSON.parse(words[1]).start,
		dial: byId.get(dial[1]),
		elementById: (id) => document.getElementById(id),
		said: () => byId.get("day-announcement"),
		press(el, type = "click") {
			for (const listener of inside(el).listeners.get(type) ?? [])
				listener({ type });
			for (let n = 0; frames.length && n < MAX_FRAMES; n++) frames.shift()();
		},
	};
};

export const openBuiltRegister = async (state, html = built(BUILT_PAGE)) => {
	const location = new URL(pathToFileURL(BUILT_PAGE).href + state);
	const document = builtDocument(html);
	document.readyState = "complete";
	let fontsReady;
	document.fonts = {
		ready: new Promise((resolve) => {
			fontsReady = resolve;
		}),
	};
	const landings = [];
	for (const target of document.querySelectorAll(".row, .section, #finder")) {
		target.scrollIntoView = ({ block }) =>
			landings.push({ id: target.id, block });
	}
	const words = JSON.parse(document.getElementById("sunset-words").textContent);
	const script = document
		.querySelectorAll("script[src]")
		.find((node) =>
			readLogicalScriptAddress(node.getAttribute("src")).endsWith("sunset.js"),
		);
	assert.ok(script, "the page loads the register bundle");
	const frames = [];
	const listeners = new Map();
	const sandbox = {
		document,
		location,
		URL,
		URLSearchParams,
		console,
		getSelection: () => "",
		history: {
			replaceState(_state, _title, address) {
				location.href = new URL(address, location);
			},
		},
		...browserFrameStubs(frames),
		addEventListener(type, listener) {
			listeners.set(type, listener);
		},
		MutationObserver: class {
			observe = () => undefined;
		},
	};
	sandbox.window = sandbox;
	vm.runInNewContext(
		built(join(APP, "../../dist/cloudsunset", script.getAttribute("src"))),
		sandbox,
	);
	assert.deepEqual(
		landings,
		[],
		"the app must wait for the font metrics before landing",
	);
	fontsReady();
	await document.fonts.ready;
	for (let count = 0; frames.length && count < MAX_FRAMES; count++)
		frames.shift()();
	const flush = () => {
		for (let count = 0; frames.length && count < MAX_FRAMES; count++)
			frames.shift()();
	};
	const changeHash = (hash) => {
		location.hash = hash;
		listeners.get("hashchange")();
		flush();
	};
	return { document, location, words, landings, flush, changeHash };
};
