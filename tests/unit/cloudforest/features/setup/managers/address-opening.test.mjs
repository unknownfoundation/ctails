// Address startup uses the selected route, updates its controls and releases the opening screen.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	address,
	bindEndingScreen,
} from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	gameData,
	startGameTables,
} from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { buildPartLoader } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import {
	bindAbout,
	showAboutSheet,
	startAboutSheet,
} from "../../../../../../src/cloudforest/features/about/about-sheet.mjs";
import {
	bindAddressOpening,
	startAddress,
} from "../../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import { readSelectedAreas } from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import { bindStartTable } from "../../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { applyWrappedNames } from "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import { applyQuietFocus } from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import {
	chunks,
	setup,
} from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";

const games = ["last-card", "ladder", "collect", "flash"],
	seatValues = ["1", "2", "3", "4"];

const startAddressOpening = async (
	query,
	test,
	{
		hash = "",
		saved = false,
		unsupported = false,
		hiddenSeats = [],
		failedPart = false,
		historyState = null,
	} = {},
) => {
	const { page, dialog, notices } = setup(query, test);
	const main = page.getElementById("main");
	main.insertAdjacentHTML("beforeend", chunks.end.markup);
	const table = page.getElementById("table"),
		end = page.getElementById("end"),
		field = dialog.querySelector(".name-in");
	bindEndingScreen(end);
	const routed = [],
		replaced = [],
		parts = [],
		started = [],
		warnings = [],
		tasks = [];
	test.after(() => Reflect.deleteProperty(globalThis, "location"));
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.location = Object.assign(
		new URL(`https://example.test/cloudforest/index.html?${query}${hash}`),
		{ assign: () => undefined },
	);
	window.location = location;
	window.history = {
		state: historyState,
		replaceState(state, _title, url) {
			this.state = state;
			if (url) replaced.push(url);
		},
	};
	window.setTimeout = (callback, milliseconds) => {
		tasks.push({ callback, milliseconds });
		return tasks.length;
	};
	window.clearTimeout = () => undefined;
	window.IntersectionObserver = class {
		constructor(deliver) {
			this.deliver = deliver;
		}
		observe(target) {
			this.deliver([{ target, isIntersecting: true }]);
		}
		unobserve = () => undefined;
	};
	test.after(() => Reflect.deleteProperty(globalThis, "Node"));
	globalThis.Node = { TEXT_NODE: 3 };
	globalThis.getComputedStyle = () => ({ getPropertyValue: () => "100ms" });
	page.documentElement.classList.replace = () => undefined;
	page.documentElement.setAttribute("data-opening-table", "");
	main.dataset.screen = "opening";
	const selected = dialog.querySelectorAll('input[name="seats"]');
	for (const item of selected)
		if (hiddenSeats.includes(item.value)) item.closest("label").hidden = true;
	if (hiddenSeats.length) {
		page.getElementById("game-data").textContent = JSON.stringify({
			...gameData,
			offers: {
				...gameData.offers,
				"last-card": {
					...gameData.offers["last-card"],
					seats: gameData.offers["last-card"].seats.filter(
						(count) => !hiddenSeats.includes(String(count)),
					),
				},
			},
		});
		startGameTables(() => "wide");
	}
	const way = dialog.querySelector('input[name="answers"][value="aloud"]');
	field.setSelectionRange = (start, finish) => {
		field.selection = [start, finish];
	};
	window.CTales.parts.start = () => ({
		retry: (name) => {
			parts.push(name);
			if (failedPart && name.startsWith("deck-"))
				return Promise.resolve({
					state: "failed",
					reason: "deck did not load",
				});
			return Promise.resolve({ state: "ready", content: chunks[name] });
		},
	});
	buildPartLoader();
	page.getElementById("table-style-end").before = (sheet) => sheet.onload();
	bindAbout({
		isOpeningBlocked: () => false,
	});
	startAboutSheet();
	bindAddressOpening({ showAboutSheet, applyQuietFocus, applyWrappedNames });
	bindStartTable({
		applyPlayingCheckpointRecovery: () => {
			routed.push("saved");
			return Promise.resolve(saved);
		},
		startPlayReview: (game) => {
			routed.push(game);
			return Promise.resolve(!unsupported);
		},
		startPlaying: async (game) => started.push(game),
		applyTableResources: async () => undefined,
		loadBoardViews: async () => undefined,
	});
	test.mock.method(console, "error", (...messages) => warnings.push(messages));
	await startAddress();
	const opened = page.documentElement.hasAttribute("data-opening-table");
	const grows = page.querySelectorAll(".motion-grow").length;
	const sampleFocus = page.activeElement === field;
	const held = field.closest(".name-field").classList.contains("is-focus");
	if (held) await field.fire("blur");
	return {
		page,
		dialog,
		main,
		table,
		end,
		field,
		routed,
		replaced,
		parts,
		opened,
		grows,
		tasks,
		way,
		notices,
		started,
		warnings,
		sampleFocus,
		held,
		released: !field.closest(".name-field").classList.contains("is-focus"),
		query: String(address),
	};
};

it("releases startup when a requested part fails", async (test) => {
	const result = await startAddressOpening("step=3&areas=storage", test, {
		failedPart: true,
	});
	assert.equal(result.warnings[0][0].message, "deck did not load");
	assert.equal(result.opened, false);
	assert.equal(result.dialog.open, false);
	assert.ok(result.notices.plate.matches(":popover-open"));
});

it("drops only the invalid game parameter", async (test) => {
	const issued = await startAddressOpening(
		"game=unknown&state=choose&sound=off",
		test,
		{ hash: "#anchor" },
	);
	assert.deepEqual(issued.routed, ["last-card"]);
	assert.deepEqual(issued.replaced, [
		"/cloudforest/index.html?state=choose&sound=off#anchor",
	]);
	assert.equal(issued.query, "state=choose&sound=off");
});

for (const game of games) {
	it(`opens the old ${game} review at its canonical pause URL`, async (test) => {
		const prefix = game === "last-card" ? "" : `game=${game}&`;
		const issued = await startAddressOpening(
			`${prefix}state=abandon&sound=off`,
			test,
			{ saved: true, hash: "#anchor" },
		);
		assert.deepEqual(issued.replaced, [
			`/cloudforest/index.html?${prefix}state=paused&sound=off#anchor`,
		]);
		assert.deepEqual(issued.routed, [game]);
		assert.equal(new URLSearchParams(issued.query).get("state"), "paused");
	});
}

it("routes a supported game, the end view and a plain saved game to the table", async (test) => {
	for (const game of games) {
		const issued = await startAddressOpening(
			`game=${game}&state=question`,
			test,
			{ saved: true },
		);
		assert.deepEqual(issued.routed, [game]);
		assert.deepEqual(issued.replaced, []);
		assert.equal(issued.opened, false);
		assert.equal(issued.grows, 0);
	}
	assert.deepEqual((await startAddressOpening("screen=end", test)).routed, [
		"last-card",
	]);
	const plain = await startAddressOpening("", test, { saved: true });
	assert.deepEqual(plain.routed, ["saved"]);
	assert.equal(plain.opened, false);
	assert.equal(plain.grows, 0);
});

it("opens the catalogue once on deliberate return, even while the old save is durable", async (test) => {
	const issued = await startAddressOpening("", test, {
		saved: true,
		historyState: { forestEndedTable: true },
	});
	assert.deepEqual(issued.routed, []);
	assert.equal(issued.main.dataset.screen, "setup");
	assert.ok(issued.notices.plate.matches(":popover-open"));
	assert.ok(issued.grows > 0);
	assert.ok(issued.tasks.length > 0);
	assert.equal(issued.opened, false);
	assert.equal(issued.page.activeElement?.id, "setup-heading");
});

it("opens About from its query or fragment and leaves it closed on ordinary arrival", async (test) => {
	for (const [query, hash] of [
		["dialog=about", ""],
		["", "#about"],
	]) {
		const issued = await startAddressOpening(query, test, { hash });
		assert.equal(issued.page.getElementById("about").open, true);
		assert.equal(issued.opened, false);
	}
	const plain = await startAddressOpening("", test);
	assert.equal(plain.page.getElementById("about").open, false);
	assert.equal(plain.main.dataset.screen, "setup");
	assert.equal(plain.dialog.dataset.seats, "2");
	assert.equal(plain.way.checked, false);
	assert.ok(plain.grows > 0);
	assert.ok(plain.tasks.length > 0);
	assert.equal(plain.opened, false);
});

it("opens the addressed setup step, game, allowed seats and areas", async (test) => {
	for (const [query, page, game, seats] of [
		["step=2", "1", "last-card", "2"],
		["step=3&game=ladder&areas=storage", "2", "ladder", "2"],
		["step=2&seats=1", "1", "last-card", "2"],
		["step=2&seats=1&game=ladder", "1", "ladder", "1"],
		["step=2&seats=4", "1", "last-card", "4"],
		["step=2&seats=5", "1", "last-card", "2"],
		["screen=setup&state=small", "1", "last-card", "4"],
	]) {
		const opened = await startAddressOpening(query, test);
		assert.equal(opened.dialog.open, true, query);
		assert.equal(opened.dialog.dataset.page, page, query);
		assert.equal(opened.dialog.dataset.game, game, query);
		assert.equal(opened.dialog.dataset.seats, seats, query);
		assert.ok(opened.parts.includes("deck-storage"), query);
		assert.equal(opened.main.dataset.screen, "setup", query);
		const seatParam = new URLSearchParams(query).get("seats");
		if (seatValues.includes(seatParam))
			assert.deepEqual(
				[
					opened.main.dataset.seats,
					opened.table.dataset.seats,
					opened.end.dataset.seats,
				],
				[seatParam, seatParam, seatParam],
				query,
			);
	}
	const hidden = await startAddressOpening("step=2&seats=4", test, {
		hiddenSeats: ["4"],
	});
	assert.equal(
		hidden.dialog.querySelector('input[name="seats"][value="4"]').checked,
		false,
	);
	assert.equal(hidden.dialog.dataset.seats, "2");
	await startAddressOpening("step=3&areas=storage", test);
	assert.deepEqual(readSelectedAreas(), ["storage"]);
	assert.equal((await startAddressOpening("step=1", test)).dialog.open, false);
});

it("keeps unsupported play and end addresses out of setup, and opens no rules on the game page, whose rules have pages of their own", async (test) => {
	for (const query of [
		"game=flash&state=question&seats=3",
		"screen=end&game=flash",
	]) {
		const unavailable = await startAddressOpening(query, test, {
			unsupported: true,
		});
		assert.equal(unavailable.dialog.open, false);
		assert.ok(unavailable.grows > 0);
		assert.ok(unavailable.tasks.length > 0);
		assert.equal(unavailable.opened, false);
	}
	const reading = await startAddressOpening("rules=collect", test);
	assert.equal(reading.dialog.open, false);
	assert.equal(reading.page.getElementById("about").open, false);
});

it("applies the Say mode to an explicit or shown setup", async (test) => {
	for (const query of ["step=2&answers=aloud", "step=2&state=shown"]) {
		const addressed = await startAddressOpening(query, test);
		assert.equal(addressed.way.checked, true, query);
		assert.equal(addressed.table.dataset.answers, "aloud", query);
	}
	assert.equal((await startAddressOpening("step=2", test)).way.checked, false);
});

it("sets only the requested notice", async (test) => {
	const lost = await startAddressOpening("notice=1", test);
	assert.ok(lost.notices.plate.matches(":popover-open"));
	assert.deepEqual(lost.started, ["last-card"]);
	for (const [query, label] of [
		["notice=unavailable", "notice.store"],
		["notice=tabs", "notice.tabs"],
		["", null],
	]) {
		const addressed = await startAddressOpening(query, test);
		if (label) assert.equal(addressed.notices.words.dataset.label, label);
		else assert.equal(addressed.notices.plate.matches(":popover-open"), false);
	}
});

it("focuses and wraps the sample name only in the named Your table fixture and releases its focus", async (test) => {
	const named = await startAddressOpening("step=2&state=naming", test);
	assert.equal(named.field.value, gameData.typing);
	assert.equal(named.sampleFocus, true);
	assert.deepEqual(named.field.selection, [
		gameData.typing.length,
		gameData.typing.length,
	]);
	assert.equal(named.held, true);
	assert.equal(named.released, true);
	for (const query of ["step=2", "step=3&state=naming", "step=3"])
		assert.equal(
			(await startAddressOpening(query, test)).sampleFocus,
			false,
			query,
		);
});

it("unknown review keys, windows and out-of-range setup steps leave the game choice open", async (test) => {
	for (const query of ["", "foo=bar", "dialog=nothing", "step=7"]) {
		const result = await startAddressOpening(query, test);
		assert.equal(result.main.dataset.screen, "setup", query);
		assert.equal(result.dialog.open, false, query);
		assert.equal(result.page.getElementById("about").open, false, query);
		assert.deepEqual(result.warnings, [], query);
		assert.equal(result.notices.plate.matches(":popover-open"), false, query);
	}
	const lawful = await startAddressOpening("step=2", test);
	assert.equal(lawful.dialog.open, true);
	assert.equal(lawful.dialog.dataset.page, "1");
});

it("Your table offers one seat only for Ladder and Flash cards", async (test) => {
	for (const [game, expected] of [
		["last-card", ["2", "3", "4"]],
		["ladder", ["1", "2", "3", "4"]],
		["collect", ["2", "3", "4"]],
		["flash", ["1", "2", "3", "4"]],
	]) {
		const { dialog } = await startAddressOpening(`step=2&game=${game}`, test);
		const shown = dialog
			.querySelectorAll('input[name="seats"]')
			.filter((input) => !input.closest(".set-choice").hidden);
		assert.deepEqual(
			shown.map((input) => input.value),
			expected,
			game,
		);
	}
});
