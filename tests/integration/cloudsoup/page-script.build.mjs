// Run page logic before minification against each built page’s markup; delivery checks and browser runs prove the minified bytes.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { Script } from "node:vm";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import {
	buildModuleBindings,
	findImportedBinding,
} from "../../../scripts/shared/browser-bundles/read-module-bindings.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { PART_DELIVERY } from "../../../scripts/shared/config/part-delivery.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readPart } from "../../../scripts/shared/delivery/write-parts.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../scripts/shared/syntax/read-program.mjs";
import {
	ROOT,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { markupWindow } from "../../support/cloudsoup/markup-window.mjs";
import { built, DIST } from "../../support/cloudsoup/page-records.mjs";
import { withNoticeBinding } from "../../support/notice-binding.mjs";

const CARD_PAGE = "cloudsoup/storage/amazon-s3/index.html";
const AREA_PAGE = "cloudsoup/storage/index.html";
const PHONE_VIEW_WIDTH = 360;
const DESKTOP_VIEW_WIDTH = 1440;
const VISIBLE_SECTION_BOUNDS = { top: 10, bottom: 200 };
const BELOW_VIEW_SECTION_BOUNDS = { top: 900, bottom: 1200 };
const TARGET_PAGE_TOP = 160;
const TARGET_HEIGHT = 72;
const STARTING_SCROLL = 640;
const EXPECTED_SECTION_TRACE = [
	{ scroll: 640, top: -480, bottom: -408, behavior: "before click" },
	{ scroll: 160, top: 0, bottom: 72, behavior: "smooth" },
	{ scroll: 160, top: 0, bottom: 72, behavior: "settled" },
];

const registry = readPageRegistry(
	resolveSourceUrl("src/cloudsoup/page-registry.mjs"),
);
const scripts = new Map();
const mainScript = readSiteBuild(
	"cloudsoup",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
).scripts;
const mainBundle = buildProductPageBundle(ROOT, "cloudsoup", {
	script: mainScript,
	buildOptions: {
		environment: process.env,
		bundle: BUNDLE_SETTINGS,
		options: { minify: false },
	},
}).text;
const part = readPart(
	{
		name: "search-index",
		text: readFileSync(
			findScriptAddress(DIST + "cloudsoup/parts/search-index.js"),
			"utf8",
		),
	},
	PART_DELIVERY,
);

function pageScriptText(file) {
	const builtScript = readFileSync(DIST + file, "utf8");
	return readLogicalScriptAddress(file) === mainScript.out
		? withNoticeBinding(mainBundle)
		: builtScript;
}

function startPage(
	page,
	state,
	isNarrow,
	navigationType = "navigate",
	searchIndex = part.content,
) {
	const environment = markupWindow(
		built(page),
		page + state,
		isNarrow,
		navigationType,
		searchIndex,
	);
	const { document, window } = environment;
	for (const tag of document.querySelectorAll("script")) {
		const src = tag.getAttribute("src");
		const file = src ? new URL(src, window.location).pathname.slice(1) : null;
		const script = file
			? (scripts.get(file) ??
				new Script(pageScriptText(file), {
					filename: file,
				}))
			: new Script(tag.textContent, { filename: page });
		if (file) scripts.set(file, script);
		script.runInNewContext(window);
	}
	return environment;
}

it("renders the cross-product-built heading id in the search results", async () => {
	const id = "area/a:b";
	const headingId = buildDomId("results-" + id);
	const area = {
		id,
		headingId,
		name: { text: "Area", ref: "index#name" },
		cycle: 1,
		cards: [
			{
				names: "fixture",
				definition: "",
				html: '<li><a href="storage/index.html">Fixture</a></li>',
			},
		],
	};
	const { document } = startPage(AREA_PAGE, "?q=fixture", false, "navigate", {
		areas: [area],
		uncovered: [],
	});
	await setImmediate();
	assert.equal(document.getElementById("drop").dataset.partState, "ready");
	const groups = document.getElementById("results").children;
	assert.equal(groups.length, 1);
	const [group] = groups;
	assert.equal(group.children[0].children[1].id, headingId);
	assert.equal(group.getAttribute("aria-labelledby"), headingId);
});

it("opens About after a malformed fragment and recovers when the hash changes to a valid tab", async () => {
	const { document, window, events, pending } = startPage(
		CARD_PAGE,
		"?dialog=about#%",
		true,
	);
	assert.ok(document.getElementById("about").open);
	const section = document.getElementById("amazon-s3--parts");
	let selected = 0;
	section.getBoundingClientRect = () =>
		selected ? VISIBLE_SECTION_BOUNDS : BELOW_VIEW_SECTION_BOUNDS;
	section.scrollIntoView = () => {
		selected++;
	};
	for (const hash of [
		"#%E2%82",
		"#%25",
		"#%2525",
		"#caf%C3%A9",
		"#a+b",
		"#",
		"#unknown",
		"#%61mazon-s3--parts",
	]) {
		window.location.hash = hash;
		for (const change of events.get("hashchange")) change();
		for (const resize of events.get("resize")) resize();
	}
	await Promise.all(pending);
	assert.equal(selected, 1);
	assert.equal(
		document
			.querySelector('.marks a[href="#amazon-s3--parts"]')
			.getAttribute("aria-current"),
		"location",
	);
});

it("marks an encoded tab on startup and focuses its heading when selected", async () => {
	const { document, events, pending } = startPage(
		CARD_PAGE,
		"#%61mazon-s3--parts",
		false,
	);
	const section = document.getElementById("amazon-s3--parts");
	const tab = document.querySelector('.marks a[href="#amazon-s3--parts"]');
	section.getBoundingClientRect = () => VISIBLE_SECTION_BOUNDS;
	for (const load of events.get("load")) load();
	await Promise.all(pending);
	assert.equal(tab.getAttribute("aria-current"), "location");
	document.click(tab);
	assert.equal(document.activeElement, section.querySelector("h2"));
});

it("ships one family decoder for target resolution, the current tab and About", () => {
	const decoder = "src/shared/addresses/read-fragment-id.mjs";
	const callers = listBrowserModulePaths(ROOT, mainScript.entry).flatMap(
		(file) => {
			const ast = parseScript(
				readFileSync(resolveSourceUrl(file), "utf8"),
				file,
			);
			const bindings = buildModuleBindings(ast, file);
			return [...readScriptNodes(ast)]
				.filter(({ node }) => {
					if (node.type !== "CallExpression") return false;
					const imported = findImportedBinding(node.callee, bindings);
					return (
						imported?.source === decoder && imported.name === "readFragmentId"
					);
				})
				.map(() => file);
		},
	);
	assert.deepEqual(callers.sort(), [
		"src/cloudsoup/adapters/reference-page.mjs",
		"src/cloudsoup/features/about/about-manager.mjs",
		"src/cloudsoup/features/reference/adapters/reading-layout.mjs",
	]);
	const script = readFileSync(findScriptAddress(DIST + mainScript.out), "utf8");
	const decoded = [
		...readScriptNodes(parseScript(script, mainScript.out)),
	].filter(
		({ node }) =>
			node.type === "CallExpression" &&
			node.callee.name === "decodeURIComponent",
	);
	assert.equal(decoded.length, 1);
});

it("starts the built Soup bundle on the markup for every registered address", async (t) => {
	assert.ok(part.content, part.problem);
	let started = 0;
	for (const { page, state } of registry.states) {
		for (const isNarrow of [false, true]) {
			const address = page + state;
			try {
				const { window, document, events, pending } = startPage(
					page,
					state,
					isNarrow,
				);
				for (const load of events.get("load") ?? []) load();
				await Promise.all(pending);
				await setImmediate();
				const target =
					window.location.hash &&
					document.getElementById(
						decodeURIComponent(window.location.hash.slice(1)),
					);
				const readingOrder = document.getElementById("bar");
				const isCard = document.querySelector("article.soup-service");
				if (isCard)
					assert.equal(
						readingOrder.hidden,
						false,
						"the bottom bar starts on service pages",
					);
				else
					assert.equal(
						readingOrder,
						null,
						"the bottom bar is absent elsewhere",
					);
				assert.equal(
					document.getElementById("top-bar").hidden,
					false,
					"the phone bar starts",
				);
				if (state.includes("#"))
					assert.ok(target, "the anchor survives startup");
				if (state.includes("#term-"))
					assert.equal(
						target.querySelector(".row-button").getAttribute("aria-expanded"),
						"true",
					);
				if (state.includes("?q=")) {
					assert.equal(
						document.getElementById("drop").dataset.partState,
						"ready",
					);
					assert.ok(
						document.getElementById("results").children.length ||
							!document.getElementById("no-cards").hidden,
					);
				}
				if (state.includes("sound=off"))
					assert.equal(
						document.querySelector(".fam-sound").getAttribute("aria-pressed"),
						"false",
					);
				if (state.includes("drawer=open")) {
					assert.equal(
						document.getElementById("side").classList.contains("open"),
						isNarrow,
					);
					if (isNarrow) {
						const exit = document.getElementById("services");
						const drawer = document.getElementById("side");
						const modal = exit.closest('[aria-modal="true"]');
						assert.ok(
							modal?.contains(drawer),
							"the close and navigation share a modal",
						);
						assert.equal(exit.inert, false);
						assert.equal(document.getElementById("search-open").inert, true);
					}
				}
				assert.equal(
					document.getElementById("about").open,
					state.includes("dialog=about"),
				);
				if (state.includes("#ov-file-system"))
					assert.ok(document.getElementById("ov-file-system"));
				started++;
			} catch (error) {
				throw new Error(
					address +
						(isNarrow ? " at narrow width" : " at wide width") +
						" failed to start: " +
						error.message,
					{ cause: error },
				);
			}
		}
	}
	t.diagnostic(
		started + " registered address and viewport combinations started, 0 errors",
	);
});

it("keeps a direct service destination keyboard-reachable from the phone drawer", () => {
	const { document, window } = startPage(
		"cloudsoup/storage/amazon-efs/index.html",
		"?drawer=open",
		true,
	);
	const link = document.querySelector('.side-rows a[aria-current="page"]');
	assert.equal(
		document.getElementById("side").classList.contains("open"),
		true,
	);
	assert.equal(document.activeElement, link);
	assert.equal(
		new URL(link.getAttribute("href"), window.location).pathname,
		"/cloudsoup/storage/amazon-efs/index.html",
	);
});

async function scrollsOf(navigationType, state = "") {
	const { window, events, pending } = startPage(
		CARD_PAGE,
		state,
		false,
		navigationType,
	);
	for (const load of events.get("load") ?? []) load();
	await Promise.all(pending);
	return window.scrolls;
}

it("the browser alone places a new page and restores one the reader comes back to", async () => {
	assert.deepEqual(await scrollsOf("navigate"), []);
	assert.deepEqual(await scrollsOf("back_forward"), []);
	assert.deepEqual(await scrollsOf("reload"), []);
});

it("a sidebar link requests one smooth scroll to a hidden heading and preserves its box", async (context) => {
	for (const isNarrow of [true, false]) {
		for (const [kind, page, selector, id, localFragment] of [
			[
				"area",
				AREA_PAGE,
				'.side .go-side-area[aria-current="page"]',
				"storage--name",
			],
			[
				"service",
				CARD_PAGE,
				'.side .go[aria-current="page"]',
				"amazon-s3--name",
			],
			[
				"group anchor",
				AREA_PAGE,
				".side .go",
				"ov-file-system",
				"#ov-file-system",
			],
		]) {
			await context.test(
				kind + " at " + (isNarrow ? PHONE_VIEW_WIDTH : DESKTOP_VIEW_WIDTH),
				async (observation) => {
					const { window, document, events, pending } = startPage(
						page,
						isNarrow ? "?drawer=open" : "",
						isNarrow,
					);
					const link = document.querySelector(selector);
					if (localFragment) link.setAttribute("href", localFragment);
					const target = document.getElementById(id);
					const trace = [];
					const record = (behavior) => {
						const { top, bottom } = target.getBoundingClientRect();
						trace.push({ scroll: window.scrollY, top, bottom, behavior });
					};
					target.getBoundingClientRect = () => ({
						top: TARGET_PAGE_TOP - window.scrollY,
						bottom: TARGET_PAGE_TOP + TARGET_HEIGHT - window.scrollY,
					});
					target.scrollIntoView = ({ behavior }) => {
						window.scrollY = TARGET_PAGE_TOP;
						record(behavior);
					};
					window.scrollTo = (_left, top) => {
						window.scrollY = top;
						record("script top");
					};
					window.scrollY = STARTING_SCROLL;
					record("before click");
					if (document.click(link)) {
						window.scrollY = localFragment ? TARGET_PAGE_TOP : 0;
						if (localFragment) {
							window.location.hash = localFragment;
							record("native fragment scroll");
							for (const change of events.get("hashchange")) change();
						} else record("document navigation");
					}
					for (const load of events.get("load")) load();
					await Promise.all(pending);
					await setImmediate();
					record("settled");
					observation.diagnostic(
						JSON.stringify({
							kind,
							width: isNarrow ? PHONE_VIEW_WIDTH : DESKTOP_VIEW_WIDTH,
							trace,
						}),
					);
					assert.deepEqual(trace, EXPECTED_SECTION_TRACE);
					assert.equal(document.activeElement, target);
					document.click(link);
					assert.equal(
						trace.length,
						EXPECTED_SECTION_TRACE.length,
						"a visible target needs no scroll",
					);
				},
			);
		}
	}
});

it("a card the reader comes back to is not moved to the section its address names", async () => {
	const { window, document, events, pending } = startPage(
		CARD_PAGE,
		"#amazon-s3--parts",
		false,
		"back_forward",
	);
	let brought = 0;
	document.getElementById("amazon-s3--parts").scrollIntoView = () => {
		brought++;
	};
	for (const load of events.get("load") ?? []) load();
	await Promise.all(pending);
	assert.equal(brought, 0);
	assert.deepEqual(window.scrolls, []);
});
