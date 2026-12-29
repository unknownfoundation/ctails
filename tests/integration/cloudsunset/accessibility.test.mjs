// The published page, and the dialog's queued close event as delivered by the browser.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import {
	ROOT,
	resolveSourcePath,
} from "../../../scripts/shared/testing/roots.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { heronFixture } from "../../fixtures/cloudsunset/heron-dialog-fixture.mjs";

const VAR_TARGET_DISPLAY_INLINE_PATTERN =
	/var\(--target\)|display:\s*inline-(?:flex|block|grid)/;

const TEXT_PATTERN = /^h[1-6]$/;

const READ_TEXT_CONTENT_PATTERN = /\d{4}/;

const GROUP_KNOB_AFTER_PATTERN = /^\.group-knob::?after$/;

const BACKGROUND_COLOR_CANVAS_TEXT_PATTERN =
	/(?:^|;)\s*background(?:-color)?:\s*CanvasText\s*(?:;|$)/i;

const ROW_KNOB_PLUS_BEFORE_PATTERN = /^\.row-knob\s+\.plus::?before$/;

const ROW_KNOB_PLUS_AFTER_PATTERN = /^\.row-knob\s+\.plus::?after$/;

const SELECTORS_PATTERN = /,(?![^()]*\))/;

const TEXT_EXPRESSION = /^\s+/;

const TEXT_TEXT_PATTERN = /^:is\(([^()]*)\)$/;

const DISPLAY_NONE_PATTERN = /(?:^|;)\s*display:\s*none\s*(?:;|$)/;

const FAM_NAME_SIZE_VAR_PATTERN =
	/--fam-name-size:\s*var\(--wordmark-narrow-base\)/;

const GROUP_KNOB_BEFORE_PATTERN = /^\.group-knob::?before$/;

const MIN_HEIGHT_BLOCK_SIZE_PATTERN =
	/(?:min-height|min-block-size|block-size):\s*var\(--target\)/;

const read = (path) => readFileSync(resolveSourcePath(path), "utf8");

const built = "dist/cloudsunset/";

const page = parseHtml(read(`${built}index.html`));

const css = read(`${built}cloudsunset.css`);

const elements = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");

const all = elements(page);

const has = (node, name) => node.attributes.class?.split(" ").includes(name);

const withClass = (name) => all.filter((node) => has(node, name));

const sceneReplayImports = `
	import { bindSceneReplay } from './src/cloudsunset/features/scene/scene.mjs';
	import { readFootHeron } from './src/cloudsunset/features/foot/foot.mjs';
	import { readGroupDrawings } from './src/cloudsunset/features/register/register.mjs';`;

const runFeatureProbe = ({ contents, document, search, globals = {} }) => {
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "register-probe.js",
			contents: `
    ${contents.imports}
    ${contents.calls}
  `,
		},
		BUNDLE_SETTINGS,
	);
	vm.runInNewContext(text, {
		...globals,
		search: new URLSearchParams(search),
		document,
	});
};

const dialogAt = (search) => {
	const events = [];
	let focus = "page start";
	const document = {};
	const control = (name) => {
		const target = new EventTarget();
		target.focus = () => {
			focus = name;
		};
		target.scrollIntoView = () => undefined;
		target.ownerDocument = document;
		target.isConnected = true;
		target.toggleAttribute = () => undefined;
		return target;
	};
	const dialog = control("dialog"),
		opener = control("footer"),
		title = control("title"),
		start = control("first product");
	const close = control("Close");
	dialog.open = true;
	dialog.querySelector = (selector) => (selector === "h2" ? title : close);
	dialog.close = () => {
		dialog.open = false;
		events.push(() => dialog.dispatchEvent(new Event("close")));
	};
	dialog.showModal = () => {
		dialog.open = true;
	};
	runFeatureProbe({
		contents: {
			imports: `
      import { buildAboutDialogControls } from './src/cloudsunset/features/about/about.mjs';`,
			calls: "buildAboutDialogControls(search.get('dialog') === 'about');",
		},
		document: Object.assign(document, {
			getElementById: (id) => ({ about: dialog })[id],
			querySelector: (selector) =>
				({ ".about-open": opener, ".fam-item": start })[selector],
		}),
		search,
	});
	return {
		focus: () => focus,
		flush: () => {
			for (const event of events.splice(0)) {
				event();
			}
		},
		open: () => opener.dispatchEvent(new Event("click")),
		close: () => close.dispatchEvent(new Event("click")),
	};
};

it("leaves focus at the page start when the initial close event arrives", () => {
	const activePage = dialogAt("");
	activePage.flush();
	assert.equal(activePage.focus(), "page start");
});

it("returns from the address dialog to the first product and from the footer dialog to its opener", () => {
	const activePage = dialogAt("?dialog=about");
	activePage.flush();
	assert.equal(activePage.focus(), "title");
	activePage.close();
	activePage.flush();
	assert.equal(activePage.focus(), "first product");
	activePage.open();
	activePage.close();
	activePage.flush();
	assert.equal(activePage.focus(), "footer");
});

it("publishes Next to go, the scene, the dial and periods before the finder", () => {
	const hero = withClass("hero")[0];
	const ordered = [
		"next",
		"sky-stage",
		"ruler",
		"dial",
		"ends-bar",
		"soon-key",
	];
	assert.deepEqual(
		elements(hero).flatMap((node) => ordered.filter((name) => has(node, name))),
		ordered,
	);
	assert.deepEqual(
		elements(hero.parent).filter(
			(node) => has(node, "hero") || has(node, "finder"),
		),
		[hero, withClass("finder")[0]],
	);
});

it("checks the search field at the Sunset zoom view and reports either clipped edge or a missing field", async () => {
	const ZOOM_VIEWPORT = ["640", 640, 450];
	const FINDER_EDGES = [32, 608];
	const LEFT_CLIPPED_EDGES = [31, 120];
	const RIGHT_CLIPPED_EDGES = [464, 654];
	const { ZOOM_VIEW, checkSearchField } = await import(
		"../../browser/cloudsunset/support/zoom-geometry.mjs"
	);
	assert.deepEqual(ZOOM_VIEW, ZOOM_VIEWPORT);
	const rect = (left, right) => ({
		getBoundingClientRect: () => ({ left, right }),
	});
	const measure = (edges) =>
		checkSearchField({
			querySelector: (selector) =>
				selector === "#finder"
					? rect(...FINDER_EDGES)
					: edges && rect(...edges),
		});
	assert.deepEqual(measure(FINDER_EDGES), { read: 1, findings: [] });
	assert.equal(measure(LEFT_CLIPPED_EDGES).findings.length, 1);
	assert.equal(measure(RIGHT_CLIPPED_EDGES).findings.length, 1);
	assert.equal(measure().findings.length, 1);
});

describe("the peck the address asks for", () => {
	const heronPage = ({ withObserver = true }) => {
		const heron = heronFixture(withObserver);
		const logo = new EventTarget();
		logo.querySelector = () => new EventTarget();
		runFeatureProbe({
			contents: {
				imports: sceneReplayImports,
				calls:
					"bindSceneReplay(search.get('heron')==='pecks', { readFootHeron, readGroupDrawings });",
			},
			document: {
				documentElement: {},
				querySelectorAll: () => [],
				querySelector: (selector) =>
					({
						".hero-heron": heron.bird,
						".sky-stage": new EventTarget(),
						".sun-disc": new EventTarget(),
						".close-heron": new EventTarget(),
						".masthead-large .masthead-logo": logo,
					})[selector] ?? null,
			},
			search: "?heron=pecks",
			globals: {
				window: heron.visibility,
				...heron.visibility,
			},
		});
		return heron;
	};

	it("plays when the heron comes into view and not before, once however often it comes into view again", () => {
		const heron = heronPage({});
		heron.leavesView();
		assert.deepEqual(
			heron.starts,
			[],
			"the peck played while the heron was out of view",
		);
		heron.comesIntoView();
		assert.deepEqual(heron.starts, ["is-peck"]);
		heron.endPeck();
		heron.leavesView();
		heron.comesIntoView();
		assert.deepEqual(
			heron.starts,
			["is-peck"],
			"the heron pecked again on coming into view once more",
		);
	});
});

it("waits on first sight, stays at rest on re-entry, and replays on a press", () => {
	const stage = new EventTarget();
	const heron = heronFixture(true);
	const logo = new EventTarget();
	logo.querySelector = () => new EventTarget();
	let runAfterDelay;
	runFeatureProbe({
		contents: {
			imports: sceneReplayImports,
			calls: "bindSceneReplay(false, { readFootHeron, readGroupDrawings });",
		},
		document: {
			documentElement: { hasAttribute: () => false },
			querySelectorAll: () => [],
			querySelector: (selector) =>
				({
					".hero-heron": heron.bird,
					".sky-stage": stage,
					".sun-disc": new EventTarget(),
					".close-heron": new EventTarget(),
					".masthead-large .masthead-logo": logo,
				})[selector],
		},
		search: "",
		globals: {
			window: {
				...heron.visibility,
				setTimeout: (task) => {
					runAfterDelay = task;
				},
			},
			...heron.visibility,
		},
	});
	heron.comesIntoView();
	assert.deepEqual(
		heron.starts,
		[],
		"natural peck did not wait after first sight",
	);
	runAfterDelay();
	heron.endPeck();
	heron.leavesView();
	heron.comesIntoView();
	assert.deepEqual(heron.starts, ["is-peck"]);
	const HERON_PRESS = { clientX: 10, clientY: 10 };
	stage.dispatchEvent(Object.assign(new Event("click"), HERON_PRESS));
	assert.deepEqual(heron.starts, ["is-peck", "is-peck"]);
	heron.endPeck();
	assert.equal(heron.isPecking(), false);
});

it("draws both strokes of the disclosure glyph in forced colours", () => {
	const forced = [
		...css.matchAll(
			/@media\s*\(\s*forced-colors\s*:\s*active\s*\)\s*\{((?:[^{}]|\{[^{}]*\})*)/gi,
		),
	].flatMap(([, body]) => [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)]);
	for (const stroke of [
		new RegExp(ROW_KNOB_PLUS_BEFORE_PATTERN),
		new RegExp(ROW_KNOB_PLUS_AFTER_PATTERN),
		new RegExp(GROUP_KNOB_BEFORE_PATTERN),
		new RegExp(GROUP_KNOB_AFTER_PATTERN),
	]) {
		assert.ok(
			forced.some(
				([, selectors, body]) =>
					selectors
						.split(",")
						.some((selector) => stroke.test(selector.trim())) &&
					BACKGROUND_COLOR_CANVAS_TEXT_PATTERN.test(body),
			),
			stroke.source,
		);
	}
	assert.ok(withClass("row-knob").length > 0);
	assert.ok(
		withClass("row-knob").every((button) =>
			elements(button).some((node) => has(node, "plus")),
		),
	);
});

it("publishes tile facts outside the dormant buttons and hides script-only controls", () => {
	const PERIOD_BUTTON_COUNT = 4;
	const buttons = withClass("cell-press");
	assert.equal(buttons.length, PERIOD_BUTTON_COUNT);
	for (const button of buttons) {
		assert.ok("hidden" in button.attributes);
		assert.ok(elements(button.parent).some((node) => has(node, "cell-count")));
		assert.ok(!elements(button).some((node) => has(node, "cell-count")));
	}
	const hidden = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.filter(([, , body]) => DISPLAY_NONE_PATTERN.test(body))
		.flatMap(([, selectors]) =>
			selectors.split(SELECTORS_PATTERN).map((selector) => selector.trim()),
		);
	for (const [name, readyClass] of [
		["find", "script-ready"],
		["about-open", "script-ready"],
		["fam-sound", "has-sound"],
	]) {
		const missing = `html:not(.${readyClass})`;
		assert.ok(
			hidden.some((selector) => {
				if (!selector.startsWith(missing)) return false;
				const control = selector.slice(missing.length);
				if (!TEXT_EXPRESSION.test(control)) return false;
				const group = TEXT_TEXT_PATTERN.exec(control.trim());
				return (group ? group[1].split(",") : [control]).some(
					(arm) => arm.trim() === `.${name}`,
				);
			}),
			name,
		);
	}
	assert.ok("open" in all.find((node) => node.name === "dialog").attributes);
});

it("publishes the current wordmark and gives standalone targets the family size in the stylesheet", () => {
	const item = all.find(
		(node) => node.name === "a" && node.attributes["aria-current"] === "page",
	);
	assert.ok(elements(item).some((node) => has(node, "fam-name")));
	assert.ok(FAM_NAME_SIZE_VAR_PATTERN.test(css));
	for (const selector of [".row .row-knob", ".next-name", ".foot-maker"]) {
		const rules = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
		assert.ok(
			rules.some(
				([, names, body]) =>
					names.includes(selector) && MIN_HEIGHT_BLOCK_SIZE_PATTERN.test(body),
			),
			selector,
		);
	}
});

it("keeps maker and credit links inline with the surrounding words", () => {
	for (const name of ["about-sheet-body"]) {
		assert.ok(
			withClass(name).some((section) =>
				elements(section).some((node) => node.name === "a"),
			),
		);
		const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
		for (const [, names, body] of rules) {
			if (names.trim().endsWith(`.${name} a`))
				assert.doesNotMatch(body, VAR_TARGET_DISPLAY_INLINE_PATTERN);
		}
	}
});

it("keeps year summaries free of headings, subgroups unnamed and the hero controls in main", () => {
	const years = withClass("year");
	assert.ok(years.length > 0);
	for (const year of years) {
		const summary = elements(year).find((node) => node.name === "summary");
		assert.ok(!elements(summary).some((node) => TEXT_PATTERN.test(node.name)));
		assert.match(readTextContent(summary), READ_TEXT_CONTENT_PATTERN);
	}
	assert.ok(
		withClass("entry-group").every(
			(node) => !("aria-labelledby" in node.attributes),
		),
	);
	const main = elements(all.find((node) => node.name === "main"));
	for (const name of ["next", "dial", "ends-bar", "finder"])
		assert.ok(main.includes(withClass(name)[0]), name);
});

it("names each tile action and destination, and the slider only Date", () => {
	for (const button of withClass("cell-press")) {
		const day = new Date(`${button.attributes["data-to"]}T00:00:00Z`);
		const months = Object.values(
			readSourceRecord(read("src/shared/locales/month.mjs")),
		);
		const date = [
			day.getUTCDate(),
			months[day.getUTCMonth()],
			day.getUTCFullYear(),
		].join(" ");
		assert.ok(
			readTextContent(button).includes(`See the list on ${date}`),
			date,
		);
	}
	const dial = all.find((node) => node.attributes.id === "when");
	const label = all.find(
		(node) => node.attributes.id === dial.attributes["aria-labelledby"],
	);
	assert.equal(label && readTextContent(label), "Date");
	assert.ok(dial.attributes["aria-valuetext"]);
});
