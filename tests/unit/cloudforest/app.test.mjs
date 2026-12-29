// The composition exits quietly when a page has no table.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../../scripts/shared/syntax/read-program.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { startPage } from "../../../src/cloudforest/app.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { reachedState } from "../../browser/shared/support/addresses/registered.mjs";
import { createBoardRuntime } from "../../fixtures/cloudforest/create-board-runtime.mjs";
import { storeFixture } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { read } from "../../support/cloudforest/read-table-page-source.mjs";

it("checks for the table before reading or binding any game controls", () => {
	const lookedUp = [];
	const previous = globalThis.document;
	globalThis.document = {
		documentElement: {},
		getElementById(id) {
			lookedUp.push(id);
			return id === "main" ? {} : null;
		},
	};
	try {
		startPage({ params: {} });
		assert.deepEqual(lookedUp, ["main", "table"]);
	} finally {
		if (previous === undefined) Reflect.deleteProperty(globalThis, "document");
		else globalThis.document = previous;
	}
});

readPageInputs();

it("checks for a saved table before setup reads settings or requests answer and deck parts", async () => {
	const store = storeFixture();
	const { reads } = store;
	const { runtime } = createBoardRuntime({
		store,
		generated: true,
		game: { id: "last-card" },
	});
	await runtime.opening();
	assert.deepEqual(runtime.loaded, []);
	assert.deepEqual(runtime.sheets, []);
	assert.ok(reads.includes("cloudforest.current-table-key"));
	assert.equal(
		reads.some((key) => key.startsWith("cloudforest.answered.")),
		false,
		JSON.stringify(reads),
	);
	await runtime.start();
	assert.ok(runtime.loaded.some((path) => path.includes("answer-index")));
	assert.ok(runtime.loaded.some((path) => path.includes("deck-")));
	const checkpointRead = reads.indexOf("cloudforest.current-table-key");
	const settingsRead = reads.indexOf("cloudforest.settings");
	const answerRead = reads.findIndex((key) =>
		key.startsWith("cloudforest.answered."),
	);
	assert.ok(
		checkpointRead < settingsRead && settingsRead < answerRead,
		JSON.stringify(reads),
	);
});

it("loads only the addressed setup's resources until the player starts the table", async () => {
	const { runtime } = createBoardRuntime({
		generated: true,
		address: new URLSearchParams(
			"screen=setup&step=game&game=last-card&areas=storage",
		),
	});
	await runtime.opening();
	assert.deepEqual(runtime.warnings, []);
	assert.deepEqual(runtime.loaded, [
		"parts/list.js",
		"parts/deck-storage.js",
		"parts/answer-index.js",
	]);
	assert.deepEqual(runtime.sheets, ["table.css"]);
	assert.equal(runtime.page.getElementById("set").open, true);
	assert.equal(
		runtime.page.getElementById("table").querySelector(".hand > li[data-card]"),
		null,
	);
});

it("keeps live table preferences in the browser's store and review preferences in the visit", async () => {
	for (const review of [false, true]) {
		const store = storeFixture();
		const { reads } = store;
		const { runtime } = createBoardRuntime({
			generated: true,
			store,
			game: { id: "last-card" },
			address: new URLSearchParams(
				review ? "screen=setup&step=players&game=last-card" : "",
			),
		});
		await runtime.start();
		assert.equal(
			store.getItem("cloudforest.current-table-key") === null,
			review,
		);
		assert.equal(reads.includes("cloudforest.settings"), !review);
		const settings = JSON.parse(store.getItem("cloudforest.settings"));
		assert.equal(
			settings?.tableId ?? null,
			review ? null : runtime.table.tableId,
		);
	}
});

for (const [previous, title] of [
	[
		true,
		"reopening a checkpoint of the previous format follows lost-game recovery and shows its notice",
	],
	[
		false,
		"writes the new checkpoint with its chosen deck count and reopens that count",
	],
]) {
	it(title, async () => {
		const store = storeFixture();
		const options = { store, generated: true, game: { id: "last-card" } };
		const { runtime: first } = createBoardRuntime(options);
		await first.start();
		const key = store.getItem("cloudforest.current-table-key");
		const saved = JSON.parse(store.getItem(key));
		if (previous) {
			// The released v19 format stores this count under its original field name.
			saved.v = 19;
			Reflect.deleteProperty(saved.rules.game, "deckCount");
			saved.rules.game.deckRebuildLimit = 2;
			store.setItem(key, JSON.stringify(saved));
		} else {
			assert.equal(saved.v, 20);
			assert.equal(saved.rules.game.deckCount, 2);
		}
		const { runtime: reopened } = createBoardRuntime(options);
		await reopened.opening();
		assert.deepEqual(reopened.warnings, []);
		if (previous) {
			assert.equal(
				reopened.page.querySelector(".notice-words").dataset.label,
				"notice.lost",
			);
			assert.equal(
				reopened.page.querySelector(".page-notice").matches(":popover-open"),
				true,
			);
		} else {
			assert.equal(reopened.table.tableId, saved.tableId);
			assert.equal(reopened.table.rules.game.deckCount, 2);
			assert.deepEqual(reopened.table.covers, ["pause"]);
		}
	});
}

describe("The playing table at the page boundary", () => {
	it("all four games install one engine session and one set of lifecycle listeners", () => {
		const files = listBrowserModulePaths(
			ROOT,
			readSiteBuild(
				"cloudforest",
				undefined,
				REPOSITORY_LAYOUT.distributionFolder,
			).scripts.entry,
		).filter((p) => p.startsWith("src/cloudforest/"));
		const calls = files.flatMap((path) =>
			[
				...readScriptNodes(
					parseScript(read(path.replace("src/cloudforest/", "")), path),
				),
			]
				.map(({ node }) => node)
				.filter((node) => node.type === "CallExpression"),
		);
		assert.equal(
			calls.filter((node) => node.callee.name === "buildPlaySession").length,
			1,
		);
		assert.equal(
			calls.filter(
				(node) =>
					readMemberName(node.callee) === "request" &&
					node.callee.object.name === "wakeLock" &&
					readString(node.arguments[0]) === "screen",
			).length,
			1,
		);
		assert.equal(
			calls.filter(
				(node) =>
					readMemberName(node.callee) === "addEventListener" &&
					readString(node.arguments[0]) === "freeze",
			).length,
			1,
		);
	});

	it("a registered question needs a prompt and a registered end needs final score rows", () => {
		const visible = { checkVisibility: () => true, closest: () => null };
		const prompt = { ...visible, textContent: "Name the service." };
		const row = {
			dataset: { place: "1", score: "0", right: "0" },
			querySelector: (selector) => ({
				textContent: selector === ".end-seat-name" ? "Ibis" : "0",
			}),
		};
		const screen = { dataset: { screen: "play" } };
		const question = new Map([
			["main", screen],
			["#table", { dataset: { game: "collect", gameState: "question" } }],
		]);
		const document = {
			documentElement: {
				classList: { contains: () => true },
				hasAttribute: () => false,
			},
			querySelector: (selector) => question.get(selector),
			querySelectorAll: () => [],
		};
		const reached = runInNewContext(`(${reachedState.toString()})`, {
			document,
			URL,
			CSS: { escape: (value) => value },
		});
		assert.equal(
			reached(
				"cloudforest",
				"cloudforest/index.html?screen=table&game=collect&state=question",
			),
			false,
		);
		question.set("#question-window #question-heading", prompt);
		question.set(
			"#question-window :is(.question-actions button, .choices button, .letters li)",
			visible,
		);
		assert.equal(
			reached(
				"cloudforest",
				"cloudforest/index.html?screen=table&game=collect&state=question",
			),
			true,
		);
		screen.dataset.screen = "end";
		question.set("#end", { dataset: { seats: "2" } });
		question.set("#end-again", visible);
		question.set("#end-other", visible);
		const address = "cloudforest/index.html?screen=end&game=collect&seats=2";
		assert.equal(reached("cloudforest", address), false);
		document.querySelectorAll = () => [
			row,
			{ ...row, dataset: { ...row.dataset, place: "2" } },
		];
		assert.equal(reached("cloudforest", address), true);
	});
});

for (const [title, rejected] of [
	[
		"reports a rejected address opening to the game problem notice",
		async () => {
			const error = new Error("opening failed");
			const { runtime } = createBoardRuntime({
				openingFailure: error,
				generated: true,
			});
			await runtime.opening();
			return { runtime, error };
		},
	],
	[
		"reports a rejected visibility change to the game problem notice",
		async () => {
			const error = new Error("visibility failed");
			let readNow = () => 0;
			const { runtime } = createBoardRuntime({
				game: { id: "ladder" },
				generated: true,
				now: () => readNow(),
			});
			await runtime.opening();
			// An ordinary page without a live table ignores visibility edges.
			runtime.page.hidden = true;
			await runtime.page.fire("visibilitychange");
			assert.deepEqual(runtime.warnings, []);
			runtime.page.hidden = false;
			await runtime.start();
			readNow = () => {
				throw error;
			};
			runtime.page.hidden = true;
			await runtime.page.fire("visibilitychange");
			return { runtime, error };
		},
	],
]) {
	it(title, async () => {
		const { runtime, error } = await rejected();
		assert.deepEqual(runtime.warnings, [[error]]);
		assert.equal(
			runtime.page.querySelector(".notice-words").dataset.label,
			"notice.problem",
		);
		assert.equal(
			runtime.page.querySelector(".page-notice").matches(":popover-open"),
			true,
		);
	});
}

it("counts the time after a player's first choice and leaves the time spent looking at a review question out", async () => {
	let instant = 0;
	const { runtime } = createBoardRuntime({
		generated: true,
		address: new URLSearchParams("screen=table&game=last-card&state=question"),
		now: () => instant,
	});
	await runtime.opening();
	const { question, turnSeat } = runtime.table;
	assert.equal(question.picks.length, 0);
	instant = 81000;
	await runtime.applyPlayAction({
		type: "pick",
		choice: question.choices[0],
		id: question.id,
	});
	assert.deepEqual(Array.from(runtime.table.question.picks), [
		question.choices[0],
	]);
	assert.equal(runtime.table.seatTimes[turnSeat], 0);
	instant += 2000;
	await runtime.applyPlayAction({ type: "clock" });
	assert.equal(runtime.table.seatTimes[turnSeat], 2000);
});

it("a spoken miss on the three-player ladder takes the player down from the first rung", async () => {
	const { runtime } = createBoardRuntime({
		generated: true,
		address: new URLSearchParams(
			"screen=table&game=ladder&state=answer-shown&answers=aloud&seats=3",
		),
	});
	await runtime.opening();
	const { ladder, turnSeat } = runtime.table;
	assert.equal(ladder.rungs[turnSeat], 1);
	await runtime.clickControl({
		element: runtime.page.querySelector('[data-verdict-pick="wrong"]'),
	});
	assert.equal(runtime.table.ladder.rungs[turnSeat], 0);
});
