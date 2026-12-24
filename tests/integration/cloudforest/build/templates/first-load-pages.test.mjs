// What the first load of a Forest address paints before the table stylesheet and parts arrive.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { BUNDLE_SETTINGS } from "../../../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import { listStylesheetSourcePaths } from "../../../../../scripts/shared/delivery/build-stylesheet-bundle.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../../../src/shared/build/places.mjs";
import {
	chunks,
	html,
	read,
	registry,
	setup,
} from "../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { createBoardRuntime } from "../../../../fixtures/cloudforest/create-board-runtime.mjs";

const REL_STYLESHEET_HREF_TABLE_PATTERN = /rel="stylesheet" href="table.css"/;

readPageInputs();

const root = new URL("../../../../../", import.meta.url);

const manifest = readSiteBuild(
	"cloudforest",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
);

it("starting from a review keeps its checkpoint in the visit", (test) => {
	const table = {
		game: "flash",
		v: 20,
		tableId: "review",
		phase: "choose",
		revision: 0,
		seats: [],
		areas: [],
		answerMs: 120000,
	};
	for (const query of ["step=3", "screen=end&game=flash"]) {
		const { state, storage } = setup(query, test);
		const result = state.checkpointStore.saveOpeningCheckpoint({
			start: () => ({ table, events: [] }),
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
	const collect = (part) => {
		if (typeof part === "string") {
			for (const [, src] of part.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g))
				sources.add(src);
		} else if (part && typeof part === "object")
			Object.values(part).forEach(collect);
	};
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
		const address = new URLSearchParams(query);
		const { runtime } = createBoardRuntime({ address, pendingStyles: true });
		const document = runtime.page;
		const pageRoot = document.documentElement;
		for (
			let turn = 0;
			turn < 10000 &&
			!runtime.sheets.length &&
			pageRoot.hasAttribute("data-opening-table");
			turn++
		)
			await setImmediate();
		const home =
			address.get("notice") !== "1" &&
			(!address.has("step") || address.get("step") === "1") &&
			(address.get("screen") === "setup" ||
				!["screen", "game", "state"].some((key) => address.has(key)) ||
				(address.size === 1 && address.get("game") === "all"));
		if (home) await runtime.opening();
		assert.deepEqual(runtime.warnings, [], query);
		assert.deepEqual(runtime.sheets, home ? [] : ["table.css"], query);
		assert.equal(
			document.getElementById("main").dataset.screen,
			"setup",
			query,
		);
		assert.equal(document.getElementById("question-window"), null, query);
		assert.equal(document.getElementById("end"), null, query);
		assert.equal(document.getElementById("set").open, false, query);
		assert.equal(
			document.getElementById("table").querySelector(".hand > li[data-card]"),
			null,
			query,
		);
	}
});
