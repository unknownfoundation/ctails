// Run the actual composition and shipped lazy browser entries in a native-boundary double.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "../../../src/cloudforest/app.mjs";
import "../../../src/cloudforest/deferred-table.mjs";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { builtDocument } from "../shared/built-document.mjs";
import { buildReviewTables } from "../../../src/cloudforest/build/review-states/table-reviews.mjs";
import { chunks, html, params, registry } from "./compose-pages-fixture.mjs";
import { storeFixture } from "./table-fixtures.mjs";

const dist = new URL("../../../dist/cloudforest/", import.meta.url);

const { text: browserEntry } = buildBrowserBundle(
	ROOT,
	{
		contents: `
 import { startPage } from "./src/cloudforest/app.mjs";
 import { applySelectedGame,showSetup,readSetupAreas,buildSetupDraft } from "./src/cloudforest/features/setup/setup.mjs";
 import { applyAnswerIndex } from "./src/cloudforest/adapters/answer-index.mjs";
 import { applyAskedAreas } from "./src/cloudforest/features/setup/managers/areas.mjs";
 import { loadDecks,loadTableStyles } from "./src/cloudforest/adapters/parts.mjs";
 import { startPlaying,applyPlayingCheckpointRecovery,applyPlayIntent,onTablePress,tableScene,applyStoredTableScene,buildOwlLineParts,buildTableElement,applyPlayFocus,formatPlaceLabel } from "./src/cloudforest/features/table/table.mjs";
 import { playing } from "./src/cloudforest/features/table/managers/table-opening.mjs";
 import { readDeferredGames } from "./src/cloudforest/features/table/managers/deferred-board-views.mjs";
 import { tableMotionDone } from "./src/cloudforest/features/table/managers/table-motion.mjs";
 import { loadBoardViews } from "./src/cloudforest/adapters/board-script.mjs";
 import { applyTableResources } from "./src/cloudforest/features/table/managers/table-parts.mjs";
 import { bindEnding,showPlayReport } from "./src/cloudforest/features/ending/ending.mjs";
 window.entries={startPage,applySelectedGame,showSetup,readSetupAreas,applyAskedAreas,applyAnswerIndex,buildSetupDraft,loadDecks,loadTableStyles,startPlaying,applyPlayingCheckpointRecovery,readDeferredGames,applyPlayIntent,onTablePress,loadBoardViews,applyTableResources,bindEnding,showPlayReport,applyStoredTableScene,buildOwlLineParts,buildTableElement,applyPlayFocus,formatPlaceLabel,get table(){return playing?.table},get scene(){return tableScene},get motion(){return tableMotionDone}};
 `,
		output: "forest-test.js",
		reviewAddresses: true,
	},
	BUNDLE_SETTINGS,
);

const { text: boardEntry } = buildBrowserBundle(
	ROOT,
	{
		contents: `import { startBoardViews } from "./src/cloudforest/deferred-table.mjs";startBoardViews();`,
		output: "forest-board-test.js",
	},
	BUNDLE_SETTINGS,
);

const listParts = (parts) =>
	Object.entries(parts).map(([name, value]) => ({
		name,
		file: `${name}.js`,
		checksum: createHash("sha256").update(JSON.stringify(value)).digest("hex"),
	}));

const buildBrowserWindow = ({
	page,
	game,
	address,
	store,
	now,
	openingFailure,
	warnings,
	scheduled,
}) => {
	const events = new EventTarget();
	const seed = { collect: 11, "last-card": 7 }[game?.id] ?? 12;
	const location = new URL(
		`https://example.test/cloudforest/index.html?${address.toString()}`,
	);
	const history = {
		state: null,
		length: 1,
		replaceState(state) {
			this.state = state;
		},
	};
	if (openingFailure)
		Object.defineProperty(history, "state", {
			get() {
				throw openingFailure;
			},
		});
	const Observer = class {
		observe = () => undefined;
		unobserve = () => undefined;
		disconnect = () => undefined;
	};
	const context = {
		document: page,
		location,
		history,
		localStorage: store,
		navigator: { locks: { request: (_name, operation) => operation() } },
		performance: { now },
		crypto: {
			subtle: globalThis.crypto.subtle,
			getRandomValues: (array) => {
				array[0] = seed;
				return array;
			},
			randomUUID: () => "live",
		},
		console: { error: (...messages) => warnings.push(messages) },
		addEventListener: events.addEventListener.bind(events),
		dispatchEvent: events.dispatchEvent.bind(events),
		removeEventListener: events.removeEventListener.bind(events),
		setTimeout: (callback, delay) => {
			scheduled.push({ callback, delay });
			return scheduled.length;
		},
		clearTimeout: () => undefined,
		setInterval: () => 1,
		clearInterval: () => undefined,
		requestAnimationFrame: () => 1,
		scrollTo: () => undefined,
		getSelection: () => "",
		matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
		getComputedStyle: () => ({
			getPropertyValue: (token) =>
				token === "--motion-preference" ? "reduce" : "100ms",
			bottom: "8px",
			fontSize: "16px",
		}),
		MutationObserver: Observer,
		ResizeObserver: Observer,
		IntersectionObserver: Observer,
		URL,
		URLSearchParams,
		TextEncoder,
		TextDecoder,
		Blob,
		Response,
		DecompressionStream,
		structuredClone,
		atob,
		AbortController,
		Node: { TEXT_NODE: 3 },
		CSS: { escape: String },
		CTales: {
			forestSound: {
				isOn: () => false,
				play: () => undefined,
				wake: () => undefined,
			},
		},
	};
	context.window = context;
	page.defaultView = context;
	return context;
};

const bindPartDelivery = ({
	parts,
	page,
	context,
	sheets,
	loaded,
	pendingStyles,
	generated,
	loadHistory,
	warnings,
}) => {
	const anchor = page.getElementById("table-style-end");
	anchor.before = (sheet) => {
		sheets.push(sheet.href);
		if (!pendingStyles) sheet.onload();
	};
	const append = page.head.append.bind(page.head);
	page.head.append = (...nodes) => {
		append(...nodes);
		for (const node of nodes) {
			if (node.localName !== "script") continue;
			const source = node.src;
			loaded.push(source);
			const deliver = () => {
				try {
					if (!generated)
						runInNewContext(
							readFileSync(findScriptAddress(new URL(source, dist)), "utf8"),
							context,
						);
					else if (source === "board-views.js")
						runInNewContext(boardEntry, context);
					else if (source === "parts/list.js")
						context.CTales.parts.declare(listParts(parts));
					else {
						const name = source.slice("parts/".length, -".js".length);
						context.CTales.parts.register(name, parts[name]);
					}
					node.onload?.();
				} catch (error) {
					warnings.push([error]);
					node.onerror?.();
				}
			};
			if (loadHistory && source.includes("answer-index"))
				Promise.resolve(loadHistory()).then(deliver);
			else queueMicrotask(deliver);
		}
	};
};

const buildBoardControls = ({
	page,
	context,
	entries,
	opening,
	warnings,
	sheets,
	loaded,
	scheduled,
	store,
	game,
	way,
	seatCount,
}) => {
	let lastPosition, presentedPosition;
	const runtime = {
		page,
		context,
		entries,
		opening,
		warnings,
		sheets,
		loaded,
		scheduled,
		store,
		async start() {
			await opening();
			await Promise.all([
				entries.loadDecks(entries.readSetupAreas()),
				entries.applyAnswerIndex(),
				entries.applyTableResources(game.id),
				entries.loadBoardViews(),
			]);
			entries.applySelectedGame(game.id);
			const dialog = page.getElementById("set");
			dialog.querySelector(
				`input[name="seats"][value="${seatCount}"]`,
			).checked = true;
			for (const [index, field] of dialog
				.querySelectorAll(".name-in")
				.entries())
				field.value = ["<Fox>", "Hare", "Owl", "Bear"][index];
			for (const [index, image] of dialog
				.querySelectorAll(".draw-animal img")
				.entries())
				image.dataset.animal = ["fox", "hare", "owl", "bear"][index];
			for (const field of dialog.querySelectorAll('input[name="answers"]'))
				field.checked = field.value === way;
			const timer = dialog.querySelector('input[name="timer"][value="180"]');
			if (timer) timer.checked = true;
			if (game.id === "last-card") entries.applyAskedAreas(["storage"]);
			entries.showSetup(2);
			const length = dialog
				.querySelectorAll('input[name="length"]')
				.find((field) => !field.disabled);
			if (length) await length.click();
			const draft = entries.buildSetupDraft(game.id, String(seatCount));
			await entries.startPlaying(game.id, draft);
			await entries.motion;
			assert.deepEqual(warnings, []);
			assert.ok(entries.table);
		},
		async applyPlayingCheckpointRecovery() {
			const result = await entries.applyPlayingCheckpointRecovery();
			await entries.motion;
			assert.deepEqual(warnings, []);
			return result;
		},
		async applyPlayAction({ type, ...fields }) {
			await entries.applyPlayIntent(type, fields);
			await entries.motion;
			assert.deepEqual(warnings, []);
		},
		async clickHand(cardId) {
			const id =
				cardId ?? entries.table.zones[`hand:${entries.table.turnSeat}`][0];
			const control = page.querySelector(`.hand > li[data-card="${id}"] .pick`);
			assert.ok(control, id);
			await runtime.clickControl({ element: control });
		},
		async clickControl(attributes) {
			const control =
				attributes.element ??
				(attributes.id
					? page.getElementById(attributes.id)
					: page
							.querySelectorAll("button")
							.find(
								(button) =>
									(attributes["data-move"] !== undefined &&
										button.dataset.move === attributes["data-move"]) ||
									(attributes["data-suit"] !== undefined &&
										button.dataset.suit === attributes["data-suit"]),
							));
			assert.ok(
				control,
				attributes.id ?? attributes["data-move"] ?? attributes["data-suit"],
			);
			await entries.onTablePress({
				button: 0,
				target: control,
				stopImmediatePropagation: () => undefined,
				preventDefault: () => undefined,
			});
			await entries.motion;
			assert.deepEqual(warnings, []);
		},
		get table() {
			const position = entries.table;
			if (lastPosition !== position) {
				lastPosition = position;
				presentedPosition = structuredClone(position);
			}
			return presentedPosition;
		},
		get html() {
			const question = page.getElementById("question-window"),
				panel = page.querySelector(".game-panel");
			return (
				(panel?.innerHTML ?? "") +
				(question && !question.hidden ? question.innerHTML : "")
			);
		},
		get ending() {
			const end = page.getElementById("end");
			return {
				end,
				main: page.getElementById("main"),
				nodes: new Map(
					[
						".end-winner",
						".end-time",
						".end-owl",
						".end-game",
						".end-places",
						".end-misses",
						".missed",
						".end-collect",
						"ul",
					].map((selector) => [selector, end.querySelector(selector)]),
				),
			};
		},
	};
	return runtime;
};

export const createBoardRuntime = ({
	game,
	way = "aloud",
	seatCount = 2,
	store = storeFixture(),
	address = new URLSearchParams(),
	now = () => 0,
	loadHistory,
	pendingStyles = false,
	openingFailure,
	generated = false,
} = {}) => {
	const page = builtDocument(
		generated
			? html["index.html"]
			: readFileSync(new URL("index.html", dist), "utf8"),
	);
	const root = page.documentElement;
	const warnings = [],
		sheets = [],
		loaded = [],
		scheduled = [];
	root.dataset.screenClass = "wide";
	if (generated) root.dataset.partList = "parts/list.js";
	root.setAttribute("data-opening-table", "");
	const context = buildBrowserWindow({
		page,
		game,
		address,
		store,
		now,
		openingFailure,
		warnings,
		scheduled,
	});
	bindPartDelivery({
		parts:
			generated && address.size
				? {
						...chunks,
						...buildReviewTables(
							[...registry.states, ...registry.animations].filter(
								({ state }) => state === `?${address}`,
							),
						),
					}
				: chunks,
		page,
		context,
		sheets,
		loaded,
		pendingStyles,
		generated,
		loadHistory,
		warnings,
	});
	for (const field of page.querySelectorAll("input")) {
		field.defaultChecked = field.checked;
		field.setSelectionRange = () => undefined;
	}
	runInNewContext(browserEntry, context);
	const { entries } = context;
	const ready = entries.startPage({
		params,
		familyBindings: [{ action: "pressMainAction", keys: ["Enter"] }],
		productBindings: [],
		reviewQuery: address,
	});
	const opening = async () => {
		await ready;
		assert.equal(
			root.hasAttribute("data-opening-table"),
			false,
			"address finished",
		);
	};
	const runtime = buildBoardControls({
		page,
		context,
		entries,
		opening,
		warnings,
		sheets,
		loaded,
		scheduled,
		store,
		game,
		way,
		seatCount,
	});
	return { runtime };
};
