// The generated register’s check day initializes the date dial for a repeatable view.
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import {
	parse,
	readTextContent as textOfNode,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { builtDocument } from "../tests-lib/built-document.mjs";
import {
	ROOT,
	resolveSourcePath,
	listSourceNames,
} from "../../../scripts/shared/testing/roots.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../scripts/shared/syntax/read-program.mjs";

const APP = fileURLToPath(
	new URL("../../../src/cloudsunset/", import.meta.url),
);
const BUILT_PAGE = join(APP, "../../dist/cloudsunset/index.html");
const BUILT_SCRIPT = findScriptAddress(
	join(APP, "../../dist/cloudsunset/sunset.js"),
);
const BUILT_STYLES = join(APP, "../../dist/cloudsunset/cloudsunset.css");
const LOCALES = join(APP, "locales");
const SITE_LOCALES = fileURLToPath(
	new URL("../../../src/shared/locales/", import.meta.url),
);
const CHECKED_ON = JSON.parse(
	readFileSync(
		resolveSourcePath(join(APP, "../../data/cloudsunset/register/index.json")),
	),
).checkedOn;
const MONTH_WORDS = Object.values(
	readSourceRecord(
		readFileSync(resolveSourcePath(join(SITE_LOCALES, "month.mjs")), "utf8"),
	),
);
const SHOWING_AS_OF = readSourceRecord(
	readFileSync(resolveSourcePath(join(LOCALES, "announce.mjs")), "utf8"),
).asOf;
const DAY_MS = 86400000;
const NOON = "T12:00:00Z";
// the reader's clocks the page must not open at: a day inside the window other than the check, one long before the
// window, one long after it
const DAYS_AFTER_THE_CHECK = 75;
const BEFORE_THE_WINDOW = "2019-06-01";
const AFTER_THE_WINDOW = "2031-06-01";
const ASKED_MONTH = "2027-03";
const READER_CLOCKS = [
	[
		"a day inside the window, after the check",
		new Date(
			Date.parse(CHECKED_ON + NOON) + DAYS_AFTER_THE_CHECK * DAY_MS,
		).toISOString(),
	],
	["a day before the window", BEFORE_THE_WINDOW + NOON],
	["a day after the window", AFTER_THE_WINDOW + NOON],
];
const WORDS =
	/<script type="application\/json" id="sunset-words">([\s\S]*?)<\/script>/;
const DIAL = /<input type="range" id="([^"]+)"[^>]*\bvalue="(\d+)"/;
const PLATE = /<div class="plate">([\s\S]*?)<\/div><\/div>/;
const PLATE_AXIS = /<div class="plate-axis">([\s\S]*?<\/button>)/;
const BUTTON = /<button\b([^>]*)>([\s\S]*?)<\/button>/;
const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const CLOCK_READ = /new\s+Date\s*\(\s*\)|\bDate\s*\.\s*now\b/;
const TODAY = /\btoday\b/i;
const TIME = /<time\b/g;
const AT_REST = ":root:not([data-moved])";
const OUT_OF_SIGHT = /\b(?:visibility:\s*hidden|display:\s*none)\b/;
const MAX_FRAMES = 20;
// the urgency scale: an end is near up to nearDays days away, mid up to midDays, far beyond, set once it has come
const { nearDays: NEAR_DAYS, midDays: MID_DAYS } = readSourceRecord(
	readFileSync(resolveSourcePath(join(APP, "config/site.mjs")), "utf8"),
);
const STEP_RANK = { set: 0, near: 1, mid: 2, far: 3 };
// the days that stand either side of a limit of the scale, and the step each one is
const NEAR_LIMIT_DAYS_LEFT = [
	[NEAR_DAYS - 1, "near"],
	[NEAR_DAYS, "near"],
	[NEAR_DAYS + 1, "mid"],
];
const MID_LIMIT_DAYS_LEFT = [
	[MID_DAYS - 1, "mid"],
	[MID_DAYS, "mid"],
	[MID_DAYS + 1, "far"],
];
const END_DAY_DAYS_LEFT = [
	[1, "near"],
	[0, "set"],
	[-1, "set"],
];

function built(path) {
	assert.ok(
		existsSync(path),
		`${path} is not built (node scripts/build/product/product.mjs cloudsunset)`,
	);
	return readFileSync(path, "utf8");
}

let registerBundle;
function verifiedRegisterBundle() {
	if (registerBundle) return registerBundle;
	const { scripts } = readSiteBuild(
		"cloudsunset",
		ROOT,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const shipped = buildProductPageBundle(ROOT, "cloudsunset", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
		},
	});
	assert.ok(
		shipped.text === built(BUILT_SCRIPT),
		"the rebuilt register must match the shipped bytes",
	);
	const readable = buildProductPageBundle(ROOT, "cloudsunset", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
			options: {
				minify: false,
			},
		},
	});
	registerBundle = {
		inputs: shipped.inputs,
		readable: [...readScriptNodes(parseScript(readable.text, scripts.out))],
		shipped: [...readScriptNodes(parseScript(shipped.text, scripts.out))],
	};
	return registerBundle;
}
function directCalls(nodes, name) {
	return nodes.filter(
		({ node }) => node.type === "CallExpression" && node.callee.name === name,
	);
}
function declarationsNamed(nodes, name) {
	return nodes.filter(
		({ node }) =>
			node.id?.name === name &&
			(node.type === "FunctionDeclaration" ||
				(node.type === "VariableDeclarator" &&
					node.init?.type === "ArrowFunctionExpression")),
	);
}
const attribute = (attrs, name) =>
	(new RegExp(`\\b${name}="([^"]*)"`).exec(attrs) ?? [])[1] ?? null;
const textOf = (markup) =>
	markup
		.replace(/<[^>]*>/g, "")
		.replace(/\s+/g, " ")
		.trim();
// a day as the page writes it: the day of the month, the month's short word, the year
function written(iso) {
	const [year, month, day] = iso.split("-").map(Number);
	return `${day} ${MONTH_WORDS[month - 1]} ${year}`;
}
const daysFrom = (start, day) =>
	Math.round((Date.parse(day + NOON) - Date.parse(start + NOON)) / DAY_MS);

// the button that brings the day back stands beside the plate that follows the sun, not in it: it keeps one place
function dialButton(html) {
	const plate = PLATE.exec(html);
	assert.ok(plate, "the page holds no dial plate");
	assert.doesNotMatch(
		plate[1],
		/<button\b/,
		"Back stands in the plate that follows the sun",
	);
	const axis = PLATE_AXIS.exec(html);
	const button = axis && BUTTON.exec(axis[1]);
	assert.ok(button, "the dial holds no button beside its plate");
	return { attrs: button[1], inner: button[2], plate: plate[1] };
}

// the rules of a stylesheet that hold at every width: every rule outside a conditional block (@media, @supports, …),
// a @layer's rules included, each as its selector and its body
function rulesAtEveryWidth(css) {
	const rules = [];
	const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
	const walk = (from, to) => {
		let at = from;
		while (at < to) {
			const open = source.indexOf("{", at);
			if (open < 0 || open >= to) return;
			const prelude = source
				.slice(at, open)
				.replace(/^[\s\S]*;/, "")
				.trim();
			let depth = 1,
				close = open + 1;
			for (; close < to && depth; close++) {
				if (source[close] === "{") depth++;
				else if (source[close] === "}") depth--;
			}
			if (prelude.startsWith("@layer")) walk(open + 1, close - 1);
			else if (!prelude.startsWith("@"))
				rules.push({
					selector: prelude,
					body: source.slice(open + 1, close - 1),
				});
			at = close;
		}
	};
	walk(0, source.length);
	return rules;
}

// The made browser: every element takes any call and answers with another element, keeps what is set on it and its
// attributes, and lists its listeners; a query for several elements finds none but the ones `lists` names.
function makeBrowser({ html, clock, search, hash = "", arrange = () => ({}) }) {
	const words = WORDS.exec(html);
	const dial = DIAL.exec(html);
	assert.ok(words && dial, "the page holds no words for its script or no dial");
	const insides = new WeakMap();
	const created = [];
	const lists = {
		"#version-deadlines .sub": () => [element({ id: "versions-ahead" })],
	};
	function element(initial = {}) {
		const store = new Map(Object.entries(initial));
		const attributes = new Map();
		const listeners = new Map();
		const self = new Proxy(function made() {}, {
			get(_target, key) {
				if (store.has(key)) return store.get(key);
				if (key === Symbol.iterator) return function* none() {};
				if (key === Symbol.toPrimitive) return () => "";
				if (key === "then") return undefined;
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
				if (key === "getAttribute")
					return (name) => attributes.get(name) ?? null;
				return element();
			},
			set(_target, key, value) {
				store.set(key, value);
				return true;
			},
			apply() {
				return element();
			},
		});
		insides.set(self, { store, attributes, listeners });
		return self;
	}
	const byId = new Map([
		["sunset-words", element({ textContent: words[1] })],
		[dial[1], element({ value: dial[2] })],
	]);
	byId.set("q", element({ value: "" }));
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
		history: { replaceState() {} },
		matchMedia: () => ({ matches: true, addEventListener() {} }),
		getComputedStyle: () => ({
			animationName: "none",
			getPropertyValue: (name) =>
				name === "--q-register-wide" ? "(min-width: 64rem)" : "",
		}),
		requestAnimationFrame: (frame) => {
			frames.push(frame);
		},
		setTimeout: () => 0,
		clearTimeout: () => {},
		addEventListener: () => {},
		MutationObserver: class {
			observe() {}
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
		said: () =>
			created.find((el) => inside(el).attributes.get("aria-live") === "polite"),
		press(el, type = "click") {
			for (const listener of inside(el).listeners.get(type) ?? [])
				listener({ type });
			for (let n = 0; frames.length && n < MAX_FRAMES; n++) frames.shift()();
		},
	};
}

async function openBuiltRegister(state, html = built(BUILT_PAGE)) {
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
	for (const target of document.querySelectorAll(".row, .sec, #finder")) {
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
		matchMedia: () => ({ matches: true, addEventListener() {} }),
		getComputedStyle: () => ({
			animationName: "none",
			getPropertyValue: (name) =>
				name === "--q-register-wide" ? "(min-width: 64rem)" : "",
		}),
		requestAnimationFrame: (frame) => {
			frames.push(frame);
		},
		setTimeout: () => 0,
		clearTimeout() {},
		addEventListener(type, listener) {
			listeners.set(type, listener);
		},
		MutationObserver: class {
			observe() {}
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
	function changeHash(hash) {
		location.hash = hash;
		listeners.get("hashchange")();
		flush();
	}
	return { document, location, words, landings, flush, changeHash };
}

describe("the built page of Cloud Sunset", () => {
	it("LX.03 keeps every static group, next entry and period count in checked-day order when the dial opens", async () => {
		const staticPage = builtDocument(built(BUILT_PAGE));
		const { document } = await openBuiltRegister("");
		const checkedDay = (page) => ({
			groups: page
				.querySelectorAll("main .sub, .gone-by")
				.map((group) => [
					group.id,
					group.querySelectorAll(".row").map((row) => row.id),
				]),
			next: page
				.querySelectorAll(".next-list li:not([hidden]) a")
				.map((link) => link.getAttribute("href")),
			counts: page
				.querySelectorAll(".cell-n")
				.map((count) => count.textContent),
		});
		assert.ok(staticPage.querySelectorAll("main .row").length > 0);
		assert.deepEqual(checkedDay(document), checkedDay(staticPage));
	});

	it("LX.02 opens an encoded public alias at startup and on hash change", async () => {
		const browser = await openBuiltRegister("#%73agemaker-ai-rename");
		const { document, changeHash } = browser;
		assert.equal(
			document
				.querySelector("#sagemaker-rename .row-knob")
				.getAttribute("aria-expanded"),
			"true",
		);
		changeHash("#%73nowball-edge");
		assert.equal(
			document
				.querySelector("#snowball-edge .row-knob")
				.getAttribute("aria-expanded"),
			"true",
		);
	});

	it("LX.02 opens at a malformed hash and recovers through subsequent hash changes", async () => {
		const { document, changeHash } = await openBuiltRegister("#%");
		const context = document.getElementById("entry-context");
		assert.ok(document.documentElement.classList.contains("is-live"));
		assert.ok(context.hidden);
		for (const hash of [
			"#%E2%82",
			"#",
			"#unknown",
			"#a+b",
			"#caf%C3%A9",
			"#%25",
			"#%2525",
		]) {
			changeHash(hash);
			assert.ok(context.hidden, hash);
		}
		changeHash("#%71ldb");
		assert.equal(
			document.querySelector("#qldb .row-knob").getAttribute("aria-expanded"),
			"true",
		);
		assert.ok(!context.hidden);
	});

	it("LX.02 ships one family decoder for addressed entries", () => {
		const { inputs, readable, shipped } = verifiedRegisterBundle();
		assert.ok(inputs.includes("src/shared/addresses/read-fragment-id.mjs"));
		assert.ok(
			inputs.includes("src/cloudsunset/features/register/managers/address.mjs"),
		);
		assert.equal(declarationsNamed(readable, "readFragmentId").length, 1);
		assert.equal(directCalls(readable, "readFragmentId").length, 1);
		assert.equal(directCalls(shipped, "decodeURIComponent").length, 1);
	});

	it("LX.03 keeps groups in place on input and moves tied entries and versions in name order on release", async () => {
		const { document, words, flush } =
			await openBuiltRegister("?at=2027-03-30");
		const dial = document.getElementById("when");
		const ids = (scope) =>
			document.querySelectorAll(scope + " .row").map((row) => row.id);
		const marchEnds = [
			"rds-custom-oracle",
			"workmail",
			"workspaces-thin-client",
			"service-management-connector",
		];
		const quarter = document.getElementById(marchEnds[0]).closest(".sub");
		assert.deepEqual(ids("#" + quarter.id), marchEnds);
		assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");

		dial.value = String(daysFrom(words.start, "2027-03-31"));
		await dial.fire("input");
		flush();
		assert.deepEqual(ids("#" + quarter.id), marchEnds);
		assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");

		await dial.fire("change");
		assert.deepEqual(ids(".gone-by").slice(-marchEnds.length), marchEnds);
		assert.deepEqual(ids("#" + quarter.id), []);
		assert.ok(quarter.hasAttribute("data-notime"));
		assert.deepEqual(ids("#versions-gone-2027"), ["lambda-ruby3-3"]);
		assert.equal(ids("#versions-ahead")[0], "lambda-nodejs22-x");

		dial.value = String(daysFrom(words.start, "2027-03-30"));
		await dial.fire("change");
		assert.deepEqual(ids("#" + quarter.id), marchEnds);
		assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");
		assert.deepEqual(ids("#versions-gone-2027"), []);
	});

	it("LX.03 ships one shared calculator and calls it from the live regrouping", () => {
		const { inputs, readable } = verifiedRegisterBundle();
		assert.ok(inputs.includes("src/cloudsunset/engine/register-day.mjs"));
		assert.ok(
			inputs.includes(
				"src/cloudsunset/features/register/managers/settle-register.mjs",
			),
		);
		assert.ok(
			inputs.includes(
				"src/cloudsunset/features/register/managers/day-projection.mjs",
			),
		);
		assert.equal(declarationsNamed(readable, "resolveRegisterOnDay").length, 1);
		assert.equal(directCalls(readable, "resolveRegisterOnDay").length, 2);
	});

	it("AS.02 leaves the dial on the checked day for impossible at and walk dates", async () => {
		for (const state of [
			"?at=2026-13-01",
			"?at=2026-02-30",
			"?walk=2026-13-01",
			"?walk=2026-02-29",
		]) {
			const { document, words } = await openBuiltRegister(state);
			assert.equal(
				document.getElementById("when").value,
				String(daysFrom(words.start, CHECKED_ON)),
				state,
			);
		}
	});

	it("AS.03 keeps the addressed row and its Back control in the current group under a search", async () => {
		const { document, words, landings, location } = await openBuiltRegister(
			"?at=2026-12-06&q=composer#infrastructure-composer",
		);
		const row = document.getElementById("infrastructure-composer");
		const context = document.getElementById("entry-context");
		const back = context.querySelector(".entry-context-back");
		const dial = document.getElementById("when");
		const listItem = row.parentElement;
		const remove = listItem.remove.bind(listItem);
		listItem.remove = () => {
			if (listItem.contains(document.activeElement))
				document.activeElement = document.body;
			remove();
		};
		back.focus();
		for (const [day, section] of [
			["2026-12-07", "shut-down"],
			["2026-12-06", "end-date-set"],
			["2026-12-08", "shut-down"],
		]) {
			dial.value = String(daysFrom(words.start, day));
			await dial.fire("change");
			const group = document.getElementById(section);
			assert.equal(row.closest(".sec"), group);
			assert.equal(
				context.querySelector(".entry-context-title").textContent,
				group.querySelector(".sec-head h2").textContent.trim(),
			);
			assert.equal(
				context.querySelector(".entry-context-meaning").textContent,
				group.querySelector(".sec-meaning").textContent.trim(),
			);
			assert.equal(document.activeElement, back);
			assert.ok(row.contains(back));
			assert.ok(!row.parentElement.hidden);
		}
		await back.click();
		assert.deepEqual(landings.at(-1), { id: "shut-down", block: "start" });
		assert.equal(location.hash, "");
		assert.equal(location.searchParams.get("q"), "composer");
	});

	it("gives the three lines of a narrow entry head one spacing step", () => {
		const nodes = [...listMarkupNodes(parse(built(BUILT_PAGE)))];
		const entry = nodes.find((node) => node.attributes?.id === "qldb");
		assert.ok(entry);
		const head = [...listMarkupNodes(entry)].filter((node) =>
			/^(row-name|row-when|row-move)$/.test(node.attributes?.class),
		);
		assert.deepEqual(
			head.map((node) => node.attributes.class),
			["row-name", "row-when", "row-move"],
		);
		const css = built(BUILT_STYLES);
		assert.match(css, /\.row-main\s*\{[^}]*gap:\s*var\(--s-1\);/);
		assert.match(css, /\.row-meta\s*\{[^}]*row-gap:\s*var\(--s-1\);/);
		assert.doesNotMatch(
			css,
			/\.row-(?:name|when|move)[^{}]*\{[^{}]*\bmargin(?:-[\w-]+)?\s*:/,
			"the head fields get their spacing from the group",
		);
	});

	it("renders the named links in Snowball Edge’s source column", () => {
		const nodes = [...listMarkupNodes(parse(built(BUILT_PAGE)))];
		const entry = nodes.find((node) => node.attributes?.id === "snowball-edge");
		assert.ok(entry);
		const links = [...listMarkupNodes(entry)].find(
			(node) => node.attributes?.class === "source-links",
		);
		assert.ok(links);
		const anchors = [...listMarkupNodes(links)].filter(
			(node) => node.name === "a",
		);
		assert.deepEqual(anchors.map(textOfNode), [
			"AWS page",
			"Migration guide",
			"Further reading",
			"Search the web",
		]);
		assert.ok(anchors.every((node) => node.attributes.class === "source-link"));
		const css = built(BUILT_STYLES);
		const gapsOf = (selector) =>
			[
				...css.matchAll(
					new RegExp(`\\.${selector}\\s*\\{[^}]*?\\bgap:\\s*([^;]+);`, "g"),
				),
			].map((match) => match[1]);
		assert.deepEqual(gapsOf("rows"), ["var(--list-gap)"]);
		assert.match(
			css,
			/--list-gap:\s*var\(--s-2\);/,
			"the list role resolves to the step the period tiles use",
		);
		assert.deepEqual(gapsOf("ends-bar"), ["var(--list-gap)"]);
	});

	const { states } = readSourceRecord(built(join(APP, "pages.mjs")));
	it("registers the states that exercise entry, period and link spacing", () => {
		assert.match(
			states.find((state) => state.state === "").shows,
			/even.*tile/i,
		);
		assert.match(
			states.find((state) => state.state === "#qldb").shows,
			/head spacing/i,
		);
		assert.match(
			states.find((state) => state.state === "#snowball-edge").shows,
			/even.*link/i,
		);
	});

	it("opens the addressed entry behind About when the address asks for both", async () => {
		const { document } = await openBuiltRegister("?dialog=about#qldb");
		assert.ok(document.getElementById("about").open);
		assert.equal(
			document
				.querySelector("#qldb button.row-knob")
				?.getAttribute("aria-expanded"),
			"true",
		);
	});

	it("the shipped register rejects a missing entry button", async () => {
		const withoutKnobs = built(BUILT_PAGE).replaceAll(
			'class="row-knob"',
			'class="missing-knob"',
		);
		await assert.rejects(
			openBuiltRegister("#qldb", withoutKnobs),
			/setAttribute/,
		);
	});

	for (const { state } of states) {
		it(`the built register opens ${state || "the plain address"}`, async () => {
			const { document, location, words, landings } =
				await openBuiltRegister(state);
			const hash = location.hash.slice(1);
			if (hash) {
				const row = document.getElementById(words.anchors[hash] ?? hash);
				assert.ok(row?.classList.contains("is-open"));
				assert.deepEqual(landings, [{ id: row.id, block: "start" }]);
				const knob = row.querySelector("button.row-knob");
				assert.equal(knob.getAttribute("aria-expanded"), "true");
				const card = document.getElementById(
					knob.getAttribute("aria-controls"),
				);
				assert.ok(row.contains(card) && card.querySelector("a[href]"));
				await knob.click();
				assert.equal(knob.getAttribute("aria-expanded"), "false");
				await knob.click();
				assert.equal(knob.getAttribute("aria-expanded"), "true");
			}
			const query = location.searchParams.get("q");
			if (query) {
				assert.equal(document.getElementById("q").value, query);
				assert.deepEqual(landings, [{ id: "finder", block: "start" }]);
				const shown = document
					.querySelectorAll("main .row")
					.filter((row) => !row.parentElement.hidden);
				assert.deepEqual(
					shown.map((row) => row.id).sort(),
					query === "zzzz" ? [] : ["s3-glacier-direct", "s3-glacier-select"],
				);
				const shelf = document.getElementById("find-empty");
				assert.equal(shelf.hidden, shown.length > 0);
				if (!shown.length) {
					const normalize = (text) => text.replace(/\s+/g, " ").trim();
					const status = normalize(
						document.querySelector(".find-status").textContent,
					);
					assert.ok(status);
					assert.ok(
						!normalize(shelf.textContent).includes(status),
						"the shelf repeats the search status",
					);
				}
			}
			const about = document.getElementById("about");
			assert.equal(about.open, location.searchParams.get("dialog") === "about");
			if (about.open)
				assert.equal(
					document.activeElement,
					document.getElementById(about.getAttribute("aria-labelledby")),
				);
			const date =
				location.searchParams.get("at") ??
				location.searchParams.get("walk") ??
				CHECKED_ON;
			const dial = document.getElementById("when");
			assert.equal(
				dial.value,
				String(
					daysFrom(
						words.start,
						date.length === "YYYY-MM".length ? date + "-01" : date,
					),
				),
			);
		});
	}

	it("keeps a matching version visible in its destination after the day moves both ways", () => {
		const browser = makeBrowser({
			html: built(BUILT_PAGE),
			clock: CHECKED_ON + NOON,
			search: "?q=java",
			arrange({ element, lists }) {
				const row = element({
					id: "sdk-java-v1",
					dataset: { name: "sdk for java", end: "2025-12-31" },
				});
				const li = element({ firstElementChild: row, hidden: false });
				row.parentElement = li;
				let current = "versions-gone-2025";
				function section(id, year) {
					const list = element({
						append(...items) {
							if (items.includes(li)) current = id;
						},
					});
					const sec = element({
						id,
						dataset: { year },
						hiddenBySearch: false,
						querySelectorAll: () => (current === id ? [li] : []),
						querySelector: (s) =>
							s === ".rows"
								? list
								: s.includes("[hidden]")
									? current === id && !li.hidden
									: element(),
						toggleAttribute(key, value) {
							if (key === "data-nofind") sec.hiddenBySearch = value;
						},
					});
					return sec;
				}
				const ahead = section("versions-ahead"),
					past = section(current, "2025");
				lists["main .row"] = () => [row];
				lists["#version-deadlines .sub"] = lists[
					"main .sub, main .sec, .gone-by"
				] = () => [ahead, past];
				return { ahead, past };
			},
		});
		const { ahead, past } = browser.fixture;
		assert.equal(ahead.hiddenBySearch, true);
		browser.dial.value = String(daysFrom(browser.start, "2025-06-01"));
		browser.press(browser.dial, "change");
		assert.equal(ahead.hiddenBySearch, false);
		assert.equal(past.hiddenBySearch, true);
		browser.press(browser.elementById("back"));
		assert.equal(past.hiddenBySearch, false);
		assert.equal(ahead.hiddenBySearch, true);
	});

	it("counts the days left to an end once: Next to go and the entry's row say the same while the day is dragged, the day before the end, on it and after it", async () => {
		const { document, words, flush } = await openBuiltRegister("");
		const card = document
			.querySelectorAll(".next-list > li")
			.find((li) => li.getAttribute("data-end"));
		const end = card.getAttribute("data-end");
		const row = document.getElementById(
			card.querySelector("a").getAttribute("href").slice(1),
		);
		const dial = document.getElementById("when");
		const DAYS_BEFORE_THE_END = 2;
		const cases = [
			[-DAYS_BEFORE_THE_END, "in 2 days", "Ends"],
			[-1, "tomorrow", "Ends"],
			[0, "", "Ended"],
			[1, "", "Ended"],
		];
		for (const [offset, expected, label] of cases) {
			dial.value = String(daysFrom(words.start, end) + offset);
			await dial.fire("input");
			flush();
			const rowDays = row.querySelector(".days-left").textContent;
			assert.equal(rowDays, expected, `the row, ${offset} days from the end`);
			if (offset < 0)
				assert.equal(
					card.querySelector(".days-left").textContent,
					rowDays,
					`the card, ${offset} days from the end`,
				);
			assert.equal(
				row.querySelector(".date-label").textContent,
				label,
				`the row's word, ${offset} days from the end`,
			);
		}
	});

	it("RR.02 SM.01 D12 Search the web reflects the current date in either direction before a press", async () => {
		const { document, words, flush } = await openBuiltRegister("");
		const row = document.getElementById("lambda-nodejs22-x");
		const webSearch = row.querySelector("[data-web-search]");
		const dial = document.getElementById("when");
		const end = daysFrom(words.start, row.getAttribute("data-end"));
		assert.ok(new URL(webSearch.getAttribute("href")).searchParams.get("q"));
		for (const [offset, state] of [
			[-1, "Ends"],
			[0, "Ended"],
			[-1, "Ends"],
		]) {
			dial.value = String(end + offset);
			await dial.fire("input");
			flush();
			const prompt = new URL(webSearch.getAttribute("href")).searchParams.get(
				"q",
			);
			assert.ok(
				prompt.startsWith("Lambda runtime nodejs22.x (" + state + " "),
				prompt,
			);
			assert.match(
				prompt,
				offset < 0
					? /What support will this version lose\?/
					: /What support did this version lose\?/,
			);
		}
	});

	it('says "end in" of a period the day has not reached and "ended in" of one it has, counting what ended in it', async () => {
		const { document, words, flush } = await openBuiltRegister("");
		const tiles = document
			.querySelectorAll(".cell")
			.filter((cell) => cell.getAttribute("data-group"));
		const startingCounts = tiles.map(
			(tile) => tile.querySelector(".cell-n").textContent,
		);
		assert.equal(tiles.length, 4);
		const dial = document.getElementById("when");
		for (const [at, group] of words.groups.slice(0, tiles.length).entries()) {
			for (const [offset, expected] of [
				[-1, "end in"],
				[0, "ended in"],
			]) {
				dial.value = String(daysFrom(words.start, group.last) + offset);
				await dial.fire("input");
				flush();
				assert.equal(
					tiles[at].querySelector(".cell-in").textContent,
					expected,
					`${group.id}, ${offset} days from its last day`,
				);
				if (offset === 0)
					assert.equal(
						tiles[at].querySelector(".cell-n").textContent,
						startingCounts[at],
						`${group.id} counts what ended in it`,
					);
			}
		}
	});

	// the dial let go at a day: the script shows the day while it is held and settles the list on release
	async function letGoAt({ document, flush }, index) {
		const dial = document.getElementById("when");
		dial.value = String(index);
		await dial.fire("input");
		flush();
		await dial.fire("change");
		flush();
	}
	const stepOf = (element) => element.getAttribute("data-soon");

	it("gives a row and its Next to go item the step of the days left to them on the dial's day: near up to its limit, mid up to its limit, far beyond, one day either side of each limit", async () => {
		const register = await openBuiltRegister("");
		const item = register.document
			.querySelectorAll(".next-list > li")
			.find((li) => li.getAttribute("data-end"));
		const end = daysFrom(register.words.start, item.getAttribute("data-end"));
		const row = register.document.getElementById(
			item.querySelector("a").getAttribute("href").slice(1),
		);
		const cases = [
			...MID_LIMIT_DAYS_LEFT,
			...NEAR_LIMIT_DAYS_LEFT,
			...END_DAY_DAYS_LEFT,
		];
		assert.equal(cases.length, 9);
		for (const [daysLeft, step] of cases) {
			await letGoAt(register, end - daysLeft);
			assert.equal(stepOf(row), step, `the row, ${daysLeft} days left`);
			assert.equal(
				stepOf(item),
				step,
				`the Next to go item, ${daysLeft} days left`,
			);
		}
	});

	it("gives a period's tile and its plate the step of the soonest day an entry can end in it on the dial's day: one day either side of each limit, near within the period, set once it has ended", async () => {
		const register = await openBuiltRegister("");
		const [, group] = register.words.groups;
		const first = daysFrom(register.words.start, group.first),
			last = daysFrom(register.words.start, group.last);
		const tile = register.document.querySelector(
			`.cell[data-group="${group.id}"]`,
		);
		const plate = register.document.getElementById(group.id);
		assert.ok(tile && plate, "the period has a tile and a plate");
		const INSIDE_THE_PERIOD = 10;
		const cases = [...MID_LIMIT_DAYS_LEFT, ...NEAR_LIMIT_DAYS_LEFT].map(
			([daysLeft, step]) => [
				first - daysLeft,
				step,
				`${daysLeft} days before its first day`,
			],
		);
		cases.push(
			[first, "near", "on its first day"],
			[first + INSIDE_THE_PERIOD, "near", "inside it"],
			[last - 1, "near", "the day before its last"],
			[last, "set", "on its last day"],
			[last + 1, "set", "the day after its last"],
		);
		for (const [index, step, where] of cases) {
			await letGoAt(register, index);
			assert.equal(stepOf(tile), step, `the tile, ${where}`);
			assert.equal(stepOf(plate), step, `the plate, ${where}`);
		}
	});

	it("shows on every day of the dial one step to a period's tile and plate, which no row under it is sooner than, and the same step to a row and its Next to go item", async () => {
		const register = await openBuiltRegister("");
		const { document, words } = register;
		const indexOfDay = (day) => daysFrom(words.start, day);
		const stepOfDaysLeft = (left) =>
			left <= 0
				? "set"
				: left <= NEAR_DAYS
					? "near"
					: left <= MID_DAYS
						? "mid"
						: "far";
		const periods = words.groups.map((group, at) => ({
			...group,
			at,
			first: indexOfDay(group.first),
			last: indexOfDay(group.last),
		}));
		// the step the rule gives a period: the first reaches back to the dial's day, so an end in it is always one day off
		const periodStep = ({ at, first, last }, day) =>
			day >= last
				? "set"
				: stepOfDaysLeft(at === 0 ? 1 : Math.max(1, first - day));
		const ends = [...new Set(words.ends_all.map(indexOfDay))];
		const SAMPLED_ENDS = 12;
		const sampled = ends.filter(
			(_end, at) => at % Math.ceil(ends.length / SAMPLED_ENDS) === 0,
		);
		const days = new Set([0, indexOfDay(words.checkedOn)]);
		for (const { first, last } of periods)
			for (const day of [first - 1, first, last - 1, last, last + 1])
				days.add(day);
		for (const end of sampled)
			for (const day of [end - 1, end, end + 1]) days.add(day);
		const dialDays = [...days]
			.filter((day) => day >= 0 && day <= words.span)
			.sort((a, b) => a - b);
		assert.ok(dialDays.length > 40, "the sweep reads few days");
		let plates = 0,
			rowsUnderPlates = 0,
			nextItems = 0;
		for (const day of dialDays) {
			await letGoAt(register, day);
			for (const period of periods) {
				const expected = periodStep(period, day);
				const plate = document.getElementById(period.id);
				const tile = document.querySelector(`.cell[data-group="${period.id}"]`);
				assert.equal(
					stepOf(plate),
					expected,
					`the plate of ${period.id} on day ${day}`,
				);
				if (tile)
					assert.equal(
						stepOf(tile),
						expected,
						`the tile of ${period.id} on day ${day}`,
					);
				plates++;
				if (expected === "set") continue;
				for (const row of plate.querySelectorAll(".row")) {
					assert.ok(
						STEP_RANK[stepOf(row)] >= STEP_RANK[expected],
						`${row.id} is sooner than its plate ${period.id} on day ${day}`,
					);
					rowsUnderPlates++;
				}
			}
			for (const item of document
				.querySelectorAll(".next-list > li")
				.filter((li) => li.getAttribute("data-end"))) {
				const row = document.getElementById(
					item.querySelector("a").getAttribute("href").slice(1),
				);
				assert.equal(
					stepOf(item),
					stepOfDaysLeft(indexOfDay(item.getAttribute("data-end")) - day),
					`Next to go ${row.id} on day ${day}`,
				);
				assert.equal(
					stepOf(row),
					stepOf(item),
					`${row.id} and its Next to go item on day ${day}`,
				);
				nextItems++;
			}
		}
		assert.ok(
			plates > 0 && rowsUnderPlates > 0 && nextItems > 0,
			"the sweep examined no plate, row or Next to go item",
		);
	});

	it("puts each entry of No new customers under a heading its row agrees with", () => {
		const nodes = [...listMarkupNodes(parse(built(BUILT_PAGE)))].filter(
			(n) => n.type === "element",
		);
		const sections = nodes.filter((n) =>
			/^since-(?:\d{4}|unknown)$/.test(n.attributes.id ?? ""),
		);
		assert.ok(sections.length > 1);
		for (const section of sections) {
			const year = section.attributes.id.slice("since-".length);
			const plate = textOfNode(
				[...listMarkupNodes(section)].find((n) => n.name === "h3"),
			);
			const rows = [...listMarkupNodes(section)]
				.filter((n) => n.attributes?.class === "row-when")
				.map(textOfNode)
				.map((text) => text.trim());
			assert.ok(rows.length > 0, section.attributes.id);
			if (year === "unknown") {
				assert.match(plate, /with no closing date announced/);
				for (const row of rows) assert.match(row, /^Announced \d/, row);
			} else {
				assert.match(plate, new RegExp(`since ${year}`));
				for (const row of rows)
					assert.match(
						row,
						new RegExp(`^Closed to new customers \\d+ \\w+ ${year}`),
						row,
					);
			}
		}
	});

	it("stands an entry opened by its address alone: its group's name and meaning above it and a way back to the list", async () => {
		const { document } = await openBuiltRegister("#snowball-edge");
		const strip = document.getElementById("entry-context");
		assert.equal(strip.hidden, false);
		assert.equal(
			strip.querySelector(".entry-context-title").textContent,
			"End date set",
		);
		assert.equal(
			strip.querySelector(".entry-context-meaning").textContent,
			"Works until the date, then stops.",
		);
		const back = strip.querySelector(".entry-context-back");
		assert.equal(back.textContent, "Back to the list");
		await back.click();
		assert.equal(strip.hidden, true);
		assert.equal(
			document.getElementById("snowball-edge").classList.contains("is-open"),
			true,
			"the entry stays open",
		);
	});

	it("shows no context for the list as it opens by itself", async () => {
		const { document } = await openBuiltRegister("");
		assert.equal(document.getElementById("entry-context").hidden, true);
	});

	it("puts the whole list back when the empty result's Clear is pressed, and empties the field", async () => {
		const { document } = await openBuiltRegister("?q=zzzz");
		const rows = document.querySelectorAll("main .row");
		assert.ok(rows.length > 100);
		assert.ok(
			rows.every((row) => row.parentElement.hidden),
			"nothing matches zzzz, so no row shows",
		);
		assert.equal(document.getElementById("find-empty").hidden, false);
		await document.querySelector(".find-clear").click();
		assert.equal(document.getElementById("q").value, "");
		assert.equal(rows.filter((row) => row.parentElement.hidden).length, 0);
		assert.equal(document.getElementById("find-empty").hidden, true);
		assert.equal(document.querySelector(".find-status").textContent, "");
	});

	it("updates the gone tile date source with its displayed day and on Back", () => {
		const html = built(BUILT_PAGE);
		const browser = makeBrowser({
			html,
			clock: CHECKED_ON + NOON,
			search: "?at=2027-04",
			arrange({ element, lists }) {
				const parent = element({
					dataset: {
						label: "tile.by",
						labelFill: JSON.stringify({ date: { day: CHECKED_ON } }),
					},
				});
				const time = element({ parentElement: parent });
				lists["[data-now]"] = () => [time];
				return { parent, time };
			},
		});
		const { parent, time } = browser.fixture;
		for (const day of ["2027-04-01", CHECKED_ON]) {
			assert.equal(time.dateTime, day);
			assert.equal(time.textContent, written(day));
			assert.deepEqual(JSON.parse(parent.dataset.labelFill), { date: { day } });
			browser.press(browser.elementById("back"));
		}
	});

	it("the day controls expose the status of the selected day", () => {
		assert.equal(/\bpassedKey\b/.test(built(BUILT_SCRIPT)), false);
	});
	it("its script names no new Date() without a day and no Date.now", () => {
		assert.doesNotMatch(built(BUILT_SCRIPT), CLOCK_READ);
	});

	it("its inline scripts name no new Date() without a day and no Date.now", () => {
		const inline = [...built(BUILT_PAGE).matchAll(INLINE_SCRIPT)].map(
			(m) => m[1],
		);
		assert.ok(inline.length > 0, "the page holds no inline script");
		for (const source of inline) assert.doesNotMatch(source, CLOCK_READ);
	});

	for (const [which, clock] of READER_CLOCKS) {
		it(`opens at the day the register was checked when the reader's clock says ${which} (${clock.slice(0, 10)})`, () => {
			const browser = makeBrowser({
				html: built(BUILT_PAGE),
				clock,
				search: "",
			});
			assert.equal(
				browser.dial.value,
				String(daysFrom(browser.start, CHECKED_ON)),
			);
		});
	}

	it(`opens at the day an address asks for, ?at=${ASKED_MONTH} its first day, whatever the clock says`, () => {
		const browser = makeBrowser({
			html: built(BUILT_PAGE),
			clock: READER_CLOCKS[0][1],
			search: `?at=${ASKED_MONTH}`,
		});
		assert.equal(
			browser.dial.value,
			String(daysFrom(browser.start, `${ASKED_MONTH}-01`)),
		);
	});

	it("the dial's button that brings the day back shows a short word, the site's or the family's, and no date", () => {
		const { inner } = dialButton(built(BUILT_PAGE));
		const key = attribute(inner, "data-label");
		assert.ok(key, "the button names no word");
		const [namespace, name] = key.split(".");
		const file = [LOCALES, SITE_LOCALES]
			.map((folder) => resolveSourcePath(join(folder, `${namespace}.mjs`)))
			.find(existsSync);
		assert.ok(file, `no words of ${namespace}`);
		const word = readSourceRecord(readFileSync(file, "utf8"))[name];
		assert.ok(word, `no word ${key}`);
		assert.equal(textOf(inner), word);
		assert.equal(
			textOf(inner),
			"Checked day",
			"the button names where it leads",
		);
		assert.doesNotMatch(inner, TIME);
		assert.ok(!textOf(inner).includes(written(CHECKED_ON)), textOf(inner));
	});

	it("the dial's plate names one day, once: the dial's date alone holds a <time>", () => {
		const { plate } = dialButton(built(BUILT_PAGE));
		assert.equal(plate.match(TIME)?.length ?? 0, 1);
	});

	it("the checked-day button announces its action and the exact date of the check", () => {
		const { attrs, inner } = dialButton(built(BUILT_PAGE));
		const name = attribute(attrs, "aria-label");
		assert.equal(textOf(inner), "Checked day");
		assert.equal(name, "Back to the checked day, " + written(CHECKED_ON));
	});

	it("at rest the button is out of sight at every width: a rule outside every media query hides it until the day is moved", () => {
		const classes = (
			attribute(dialButton(built(BUILT_PAGE)).attrs, "class") ?? ""
		)
			.split(/\s+/)
			.filter((c) => c && c !== "action-button");
		assert.ok(classes.length > 0, "the button has no class of its own");
		const rules = rulesAtEveryWidth(built(BUILT_STYLES));
		assert.ok(rules.length > 100, `only ${rules.length} rules read`);
		const hiding = rules.filter(
			({ selector, body }) =>
				OUT_OF_SIGHT.test(body) &&
				selector
					.split(",")
					.some(
						(one) =>
							one.includes(AT_REST) &&
							classes.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(one)),
					),
		);
		assert.ok(
			hiding.length > 0,
			`no rule at every width hides .${classes.join(".")} at rest`,
		);
	});

	it("with the day moved away, a press on that button brings the dial back to the day of the check, disables it and says the day", () => {
		const html = built(BUILT_PAGE);
		const browser = makeBrowser({
			html,
			clock: CHECKED_ON + NOON,
			search: `?at=${ASKED_MONTH}`,
		});
		const button = browser.elementById(attribute(dialButton(html).attrs, "id"));
		assert.equal(
			button.disabled,
			false,
			"the button cannot be pressed while the day is moved",
		);
		browser.press(button);
		assert.equal(
			browser.dial.value,
			String(daysFrom(browser.start, CHECKED_ON)),
		);
		assert.equal(button.disabled, true);
		assert.equal(
			browser.said().textContent,
			SHOWING_AS_OF.replace("{date}", written(CHECKED_ON)),
		);
	});

	it('holds no "today": not in the built page, not in its script, not in the site\'s words', () => {
		const files = listSourceNames(LOCALES).filter((f) => f.endsWith(".mjs"));
		assert.ok(files.length > 0, "the site has no words");
		const holding = [
			...[BUILT_PAGE, BUILT_SCRIPT].filter((path) => TODAY.test(built(path))),
			...files.filter((f) =>
				TODAY.test(readFileSync(resolveSourcePath(join(LOCALES, f)), "utf8")),
			),
		];
		assert.deepEqual(holding, []);
	});
});
