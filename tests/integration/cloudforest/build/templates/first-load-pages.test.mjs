// What the first load of a Forest address paints before the table stylesheet and parts arrive.
import { BUNDLE_SETTINGS } from "../../../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../../../src/shared/build/places.mjs";
import { it } from "node:test";
import { runForestModules } from "../../../../support/cloudforest/module-probe.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ruleBook } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { listStylesheetSourcePaths } from "../../../../../scripts/shared/delivery/build-stylesheet-bundle.mjs";
import { fileURLToPath } from "node:url";

import {
	read,
	html,
	chunks,
	gameData,
	noop,
	registry,
	params,
	setup,
} from "../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import "../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../../../src/cloudforest/adapters/parts.mjs";
import "../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import "../../../../../src/cloudforest/features/setup/managers/start-table.mjs";

const REL_STYLESHEET_HREF_TABLE_PATTERN = /rel="stylesheet" href="table.css"/;

startPageInputs();

const root = new URL("../../../../../", import.meta.url);

const manifest = readSiteBuild(
	"cloudforest",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
);

it("starting from a review keeps its checkpoint in the visit", () => {
	const table = {
		game: "flash",
		v: 18,
		tableId: "review",
		phase: "choose",
		revision: 0,
		seats: [],
		areas: [],
		answerMs: 120000,
	};
	for (const query of ["step=3", "screen=end&game=flash"]) {
		const { state, storage } = setup(query);
		const result = state.checkpointStore.start({
			engine: { start: () => ({ table, events: [] }) },
			draft: {},
			inputs: {},
		});
		assert.equal(result.table, table);
		assert.equal(storage.has("cloudforest.current-table-key"), false, query);
	}
});

it("the first-load sheets paint the whole forest banner, and hide the table shell", () => {
	const sheets = {
		...manifest.screenStyles,
		"cloudforest.css": manifest.styles.entry,
	};
	const firstLoad = [
		...html["index.html"].matchAll(/<link rel="stylesheet" href="([^"]+)"/g),
	].flatMap(([, href]) =>
		sheets[href]
			? listStylesheetSourcePaths(
					fileURLToPath(root),
					sheets[href],
					BUNDLE_SETTINGS.tokenSuffixes,
				).slice(1)
			: [],
	);
	const css = firstLoad
		.filter((path) => path.endsWith(".css"))
		.map(read)
		.join("\n");
	for (const selector of [
		".pine-gold",
		".pine-green",
		".pine-back",
		".lantern-glass",
		".lantern-metal",
		".lantern-shade",
		".firefly-one",
		".firefly-two",
		".firefly-three",
		".firefly-four",
		".firefly-five",
		".firefly-six",
		".verdict-mark",
	]) {
		assert.ok(css.includes(`\n${selector} {`), selector);
	}
	assert.ok(css.includes('main[data-screen="setup"] > .table'));
	for (const game of ["last-card", "ladder", "collect", "flash"])
		assert.match(html[`rules-${game}.html`], REL_STYLESHEET_HREF_TABLE_PATTERN);
});

it("every image in a deferred table, rule or end still ships when the deck sheet changes", () => {
	const sources = new Set();
	function collect(part) {
		if (typeof part === "string") {
			for (const [, src] of part.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g))
				sources.add(src);
		} else if (part && typeof part === "object")
			Object.values(part).forEach(collect);
	}
	collect(chunks);
	assert.ok(sources.size > 0);
	const dir = new URL("dist/cloudforest/", root);
	assert.deepEqual(
		[...sources].filter((src) => !existsSync(new URL(src, dir))),
		[],
	);
});

it("every registered address shows only first-load markup while its table stylesheet is pending", async () => {
	for (const { page, state: query } of registry.states) {
		if (page !== "cloudforest/index.html") {
			assert.match(
				html[page.split("/").at(-1)],
				REL_STYLESHEET_HREF_TABLE_PATTERN,
			);
			continue;
		}
		const address = new URLSearchParams(query),
			sheets = [],
			errors = [];
		const element = {
			dataset: {},
			addEventListener: noop,
			before: (link) => sheets.push(link.href),
			querySelector: () => null,
		};
		const main = { dataset: { screen: "setup" } },
			table = { dataset: {} };
		const context = {
			address,
			main,
			table,
			resolveTableOpening: () => false,
			setup: element,
			setupDialogElement: element,
			parameterNames: params,
			seatsParameter: "seats",
			GAME_LAST_CARD: "last-card",
			ANSWERS_ALOUD: "aloud",
			GAMES: ruleBook.games,
			gameData: gameData,
			checkpointStore: { readCurrentCheckpoint: () => null },
			readPageNotices: () => ({ show: noop }),
			formatWord: (key) => key,
			findGameCard: () => element,
			STORE_NOTICE: "notice",
			startReplacementGame: noop,
			showGameStorageNotice: noop,
			showForestNotice: noop,
			soundOn: false,
			standings: noop,
			paintWrappedNames: noop,
			readChosenSetupValue: noop,
			applySeatCount: noop,
			showAboutSheet: noop,
			startLogoPressTwinkle: noop,
			scheduleMotionTask: noop,
			readMilliseconds: () => 0,
			startEntranceGrowth: noop,
			findElement: () => element,
			selectElements: () => [],
			readSetupAreas: () => [],
			loadAnswerIndex: noop,
			pageDocument: {
				getElementById: () => element,
				createElement: () => ({}),
				querySelector: () => null,
			},
			console: { error: (error) => errors.push(error.message) },
			window: {
				history: { state: null },
				CTales: {
					parts: {
						start: () => ({
							retry: async (name) => ({
								state: "ready",
								content: chunks[name],
							}),
						}),
					},
				},
			},
		};
		runForestModules({
			paths: ["adapters/parts.mjs"],
			source: "",
			sandbox: context,
		});
		context.resolveTableOpening = async ({
			gameId: _gameId,
			playView,
			screen,
		}) => {
			if (!(playView || screen === "end")) return false;
			await context.loadTableStyles();
			return true;
		};
		context.startReplacementGame = () => context.loadTableStyles();
		context.readSetupAreas = () => [];
		const opening = runForestModules({
			paths: ["features/setup/managers/address-opening.mjs"],
			source: "",
			sandbox: context,
		});
		// Let every immediately available part resolve. The stylesheet has no load event yet.
		await new Promise((resolve) => setImmediate(resolve));
		const home =
			address.get("notice") !== "1" &&
			(!address.has("step") || address.get("step") === "1") &&
			(address.get("screen") === "setup" ||
				!["screen", "game", "state"].some((key) => address.has(key)) ||
				(address.size === 1 && ["all"].includes(address.get("game"))));
		if (home) await opening;
		assert.deepEqual(errors, [], query);
		assert.deepEqual(sheets, home ? [] : ["table.css"], query);
		assert.equal(main.dataset.screen, "setup", query);
		assert.equal(table.innerHTML, undefined, query);
		assert.equal(element.innerHTML, undefined, query);
	}
});
