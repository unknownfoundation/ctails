// The published page, and the dialog's queued close event as delivered by the browser.
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import {
	ROOT,
	resolveSourcePath,
} from "../../../scripts/shared/testing/roots.mjs";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { heronFixture } from "./heron-dialog-fixture.mjs";

const read = (path) => readFileSync(resolveSourcePath(path), "utf8");
const app = "src/cloudsunset/";
const built = "dist/cloudsunset/";
const page = parse(read(built + "index.html"));
const css = read(built + "cloudsunset.css");
const elements = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");
const all = elements(page);
const has = (node, name) => node.attributes.class?.split(" ").includes(name);
const withClass = (name) => all.filter((node) => has(node, name));
const feature = (name) =>
	read(app + name)
		.replace(/^import .*\n/gm, "")
		.replace(/^export /gm, "");

function runRegisterProbe(contents, document, search, globals = {}) {
	const payload = read(built + "index.html").match(
		/id="sunset-words">([^<]+)</,
	)[1];
	const findId = document.getElementById ?? (() => null);
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "register-probe.js",
			contents: `
    import { initializeRegister } from './src/cloudsunset/adapters/register-page.mjs';
    ${contents.imports}
    initializeRegister({ params: { dialog: 'dialog', peck: 'peck' }, reviewQuery: search });
    ${contents.calls}
  `,
		},
		BUNDLE_SETTINGS,
	);
	vm.runInNewContext(text, {
		...globals,
		search: new URLSearchParams(search),
		document: {
			documentElement: {},
			querySelectorAll: () => [],
			createElement: () => ({ setAttribute() {} }),
			body: { prepend() {} },
			...document,
			getElementById: (id) =>
				id === "sunset-words"
					? { textContent: payload }
					: id === "when"
						? { closest: () => ({}) }
						: findId(id),
		},
	});
}

function dialogAt(search) {
	const events = [];
	let focus = "page start";
	function control(name) {
		const target = new EventTarget();
		target.focus = () => {
			focus = name;
		};
		target.scrollIntoView = () => {};
		target.isConnected = true;
		target.toggleAttribute = () => {};
		return target;
	}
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
	const field = control("search"),
		find = control("form"),
		empty = control("empty");
	find.querySelector = () => control("status");
	empty.querySelector = () => control("clear");
	runRegisterProbe(
		{
			imports: `
      import { bindAboutDialog } from './src/cloudsunset/features/about/about-manager.mjs';
      import { bindRegisterSearch } from './src/cloudsunset/features/register/managers/search.mjs';
      import { bindRegisterFocus } from './src/cloudsunset/features/register/managers/focus.mjs';`,
			calls: "bindAboutDialog(); bindRegisterSearch(); bindRegisterFocus();",
		},
		{
			getElementById: (id) =>
				({ about: dialog, q: field, "find-empty": empty })[id],
			querySelector: (selector) =>
				({ ".about-open": opener, ".fam-item": start, ".find": find })[
					selector
				],
		},
		search,
	);
	return {
		focus: () => focus,
		flush: () =>
			events.splice(0).forEach((event) => {
				event();
			}),
		open: () => opener.dispatchEvent(new Event("click")),
		close: () => close.dispatchEvent(new Event("click")),
	};
}

describe("Cloud Sunset accessibility", () => {
	it("leaves focus at the page start when the initial close event arrives", () => {
		const page = dialogAt("");
		page.flush();
		assert.equal(page.focus(), "page start");
	});

	it("returns from the address dialog to the first product and from the footer dialog to its opener", () => {
		const page = dialogAt("?dialog=about");
		page.flush();
		assert.equal(page.focus(), "title");
		page.close();
		page.flush();
		assert.equal(page.focus(), "first product");
		page.open();
		page.close();
		page.flush();
		assert.equal(page.focus(), "footer");
	});

	it("SM.01 D01 D14 publishes Next to go, the scene, the dial and periods before the finder", () => {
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
			elements(hero).flatMap((node) =>
				ordered.filter((name) => has(node, name)),
			),
			ordered,
		);
		assert.deepEqual(
			elements(hero.parent).filter(
				(node) => has(node, "hero") || has(node, "finder"),
			),
			[hero, withClass("finder")[0]],
		);
	});

	it("moves only the slider across a resize: before the date's plate wide, after it on a phone", () => {
		const wide = new EventTarget();
		wide.matches = false;
		const dialOrder = ["slider", "plate"];
		const moveTo = (list, index, names) => {
			const before = list
				.slice(0, index)
				.filter((name) => !names.includes(name));
			const after = list.slice(index).filter((name) => !names.includes(name));
			list.splice(0, list.length, ...before, ...names, ...after);
		};
		const dial = {
			prepend: (name) => moveTo(dialOrder, 0, [name]),
			append: (name) => moveTo(dialOrder, dialOrder.length, [name]),
		};
		vm.runInNewContext(
			feature("features/register/managers/hero-order.mjs") +
				"\nbindHeroOrder();\n",
			{
				dial,
				input: "slider",
				root: {},
				getComputedStyle: () => ({
					getPropertyValue: (name) => {
						assert.equal(name, "--q-register-wide");
						return "(min-width: 64rem)";
					},
				}),
				matchMedia: (query) => {
					assert.equal(query, "(min-width: 64rem)");
					return wide;
				},
				document: { getElementById: () => "finder" },
			},
		);
		assert.deepEqual(dialOrder, ["plate", "slider"]);
		wide.matches = true;
		wide.dispatchEvent(new Event("change"));
		assert.deepEqual(dialOrder, ["slider", "plate"]);
		wide.matches = false;
		wide.dispatchEvent(new Event("change"));
		assert.deepEqual(dialOrder, ["plate", "slider"]);
	});

	it("checks the search field at the Sunset zoom view and reports either clipped edge or a missing field", async () => {
		const { ZOOM_VIEW, checkSearchField } = await import(
			"../../browser/cloudsunset/geometry/sunset.mjs"
		);
		assert.deepEqual(ZOOM_VIEW, ["640", 640, 450]);
		const rect = (left, right) => ({
			getBoundingClientRect: () => ({ left, right }),
		});
		const measure = (edges) =>
			checkSearchField({
				querySelector: (selector) =>
					selector === "#finder" ? rect(32, 608) : edges && rect(...edges),
			});
		assert.deepEqual(measure([32, 608]), { read: 1, findings: [] });
		assert.equal(measure([31, 120]).findings.length, 1);
		assert.equal(measure([464, 654]).findings.length, 1);
		assert.equal(measure().findings.length, 1);
	});

	describe("the peck the address asks for", () => {
		function heronPage({ withObserver = true }) {
			const heron = heronFixture(withObserver);
			runRegisterProbe(
				{
					imports:
						"import { bindHeronVisibility } from './src/cloudsunset/features/scene/managers/heron-visibility.mjs';",
					calls: "bindHeronVisibility();",
				},
				{
					querySelector: (selector) =>
						selector === ".hero-heron" ? heron.bird : null,
				},
				"?peck",
				{
					window: heron.visibility,
					...heron.visibility,
				},
			);
			return heron;
		}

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

		it("plays at once where the browser has no observer of what is in view, and once", () => {
			const heron = heronPage({ withObserver: false });
			assert.deepEqual(heron.starts, ["is-peck"]);
			heron.endPeck();
			assert.deepEqual(heron.starts, ["is-peck"]);
		});
	});

	it("SM.02 D10 waits on first sight, stays at rest on re-entry, and replays on a press", () => {
		const stage = new EventTarget();
		const heron = heronFixture(true);
		let runAfterDelay;
		runRegisterProbe(
			{
				imports: `
          import { bindHeronVisibility } from './src/cloudsunset/features/scene/managers/heron-visibility.mjs';
          import { bindHeronReplay } from './src/cloudsunset/features/scene/managers/heron-replay.mjs';
          import { bindDrawingReplay } from './src/cloudsunset/features/scene/managers/drawing-replay.mjs';`,
				calls: "bindHeronVisibility(); bindHeronReplay(); bindDrawingReplay();",
			},
			{
				documentElement: { hasAttribute: () => false },
				querySelector: (selector) =>
					({
						".hero-heron": heron.bird,
						".sky-stage": stage,
						".sun-disc": new EventTarget(),
						".close-heron": new EventTarget(),
					})[selector],
			},
			"",
			{
				window: {
					...heron.visibility,
					setTimeout: (task) => {
						runAfterDelay = task;
					},
				},
				...heron.visibility,
			},
		);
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
		stage.dispatchEvent(
			Object.assign(new Event("click"), { clientX: 10, clientY: 10 }),
		);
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
			/^\.row-knob\s+\.plus::?before$/,
			/^\.row-knob\s+\.plus::?after$/,
			/^\.group-knob::?before$/,
			/^\.group-knob::?after$/,
		]) {
			assert.ok(
				forced.some(
					([, selectors, body]) =>
						selectors
							.split(",")
							.some((selector) => stroke.test(selector.trim())) &&
						/(?:^|;)\s*background(?:-color)?:\s*CanvasText\s*(?:;|$)/i.test(
							body,
						),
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
		const buttons = withClass("cell-press");
		assert.equal(buttons.length, 4);
		for (const button of buttons) {
			assert.ok("hidden" in button.attributes);
			assert.ok(elements(button.parent).some((node) => has(node, "cell-n")));
			assert.ok(!elements(button).some((node) => has(node, "cell-n")));
		}
		const hidden = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
			.filter(([, , body]) => /(?:^|;)\s*display:\s*none\s*(?:;|$)/.test(body))
			.flatMap(([, selectors]) =>
				selectors.split(/,(?![^()]*\))/).map((selector) => selector.trim()),
			);
		for (const [name, readyClass] of [
			["find", "js"],
			["about-open", "js"],
			["fam-sound", "has-sound"],
		]) {
			const missing = `html:not(.${readyClass})`;
			assert.ok(
				hidden.some((selector) => {
					if (!selector.startsWith(missing)) return false;
					const control = selector.slice(missing.length);
					if (!/^\s+/.test(control)) return false;
					const group = /^:is\(([^()]*)\)$/.exec(control.trim());
					return (group ? group[1].split(",") : [control]).some(
						(arm) => arm.trim() === "." + name,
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
		assert.ok(/--fam-name-size:\s*var\(--wordmark-narrow-base\)/.test(css));
		for (const selector of [
			".row .row-knob",
			".next-name",
			".ft-maker",
			".skip-link",
		]) {
			const rules = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
			assert.ok(
				rules.some(
					([, names, body]) =>
						names.includes(selector) &&
						/(?:min-height|min-block-size|block-size):\s*var\(--target\)/.test(
							body,
						),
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
				if (names.trim().endsWith("." + name + " a"))
					assert.doesNotMatch(
						body,
						/var\(--target\)|display:\s*inline-(?:flex|block|grid)/,
					);
			}
		}
	});

	it("keeps year summaries free of headings, subgroups unnamed and the hero controls in main", () => {
		const years = withClass("year");
		assert.ok(years.length > 0);
		for (const year of years) {
			const summary = elements(year).find((node) => node.name === "summary");
			assert.ok(!elements(summary).some((node) => /^h[1-6]$/.test(node.name)));
			assert.match(readTextContent(summary), /\d{4}/);
		}
		assert.ok(
			withClass("sub").every((node) => !("aria-labelledby" in node.attributes)),
		);
		const main = elements(all.find((node) => node.name === "main"));
		for (const name of ["next", "dial", "ends-bar", "finder"])
			assert.ok(main.includes(withClass(name)[0]), name);
	});

	it("names each tile action and destination, and the slider only Date", () => {
		for (const button of withClass("cell-press")) {
			const day = new Date(button.attributes["data-to"] + "T00:00:00Z");
			const months = Object.values(
				readSourceRecord(read("src/shared/locales/month.mjs")),
			);
			const date = [
				day.getUTCDate(),
				months[day.getUTCMonth()],
				day.getUTCFullYear(),
			].join(" ");
			assert.ok(
				readTextContent(button).includes("See the list on " + date),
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
});
