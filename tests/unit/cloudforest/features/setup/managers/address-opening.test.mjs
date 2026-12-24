// Address startup uses the selected route, updates its controls and always releases the opening screen.
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probe exercises this module with browser doubles.
import "../../../../../../src/cloudforest/board-page.mjs";
import "../../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";

const prepareContext = async ({
	address,
	main,
	table,
	end,
	setupDialogElement,
	location,
	hasSetup,
	historyState,
	replaced,
	calls,
	store,
	tabs,
	routed,
	unsupported,
	saved,
	failedPart,
	errors,
	field,
	seats,
	hasWay,
	way,
	stepState,
}) => {
	const context = {
		URLSearchParams,
		address,
		main,
		table,
		end,
		setupDialogElement,
		location,
		setup: hasSetup ? {} : null,
		parameterNames: Object.fromEntries(dimensions.map((key) => [key, key])),
		seatsParameter: "seats",
		areasParameter: "areas",
		ANSWERS_ALOUD: "aloud",
		NAME_INPUT: ".name-in",
		GAME_LAST_CARD: "last-card",
		COVER_PAUSED: "paused",
		STORE_NOTICE: "notice",
		gameData: { games, typing: "Sample Name" },
		gameOffers: Object.fromEntries(games.map((game) => [game, true])),
		window: {
			location,
			history: {
				state: historyState,
				replaceState: (...args) => replaced.push(args[2]),
			},
		},
		pageDocument: {
			documentElement: {
				removeAttribute(name) {
					if (stepState.opening) calls.push(`release ${name}`);
					stepState.opening = false;
				},
			},
			getElementById: (id) =>
				({
					notice: store,
					"notice-tabs": tabs,
					"setup-heading": { id: "setup-heading" },
				})[id],
		},
		startReplacementGame: () => calls.push("lost game"),
		showGameStorageNotice: () => {
			store.hidden = false;
		},
		showForestNotice: (key) => {
			if (key === "notice.tabs") tabs.hidden = false;
		},
		showAboutSheet: () => calls.push("about"),
		focusQuiet: (element) => calls.push(`focus ${element.id}`),
		startEntranceGrowth: () => calls.push("grow"),
		startLogoPressTwinkle: () => calls.push("twinkle"),
		// the logo's start is timed by a token; the double runs it at once to keep the order
		scheduleMotionTask: (fn) => fn(),
		readMilliseconds: () => 0,
		paintWrappedNames: () => calls.push("wrap names"),
		resolveTableOpening({ screen, playView, gameId }) {
			routed.push({ screen, playView, gameId });
			return (
				!unsupported &&
				(playView ||
					screen === "end" ||
					(saved && screen === null && !address.has("rules")))
			);
		},
		readSetupAreas: () => ["storage"],
		loadDecks: (areas) => {
			calls.push(`load ${areas.join(",")}`);
			if (failedPart) return Promise.reject(new Error("deck did not load"));
			return Promise.resolve();
		},
		loadAnswerIndex: () => calls.push("load answer index"),
		loadTableStyles: () => calls.push("load table style"),
		showPartError: (error) => errors.push(error.message),
		findElement: (selector) => {
			if (selector.startsWith("[data-rules=")) {
				return address.get("rules");
			}
			if (selector === context.NAME_INPUT) {
				return field;
			}
			if (selector.includes('[value="4"]')) {
				return seats[3];
			}
			if (hasSetup && hasWay) {
				return way;
			}
			return null;
		},
		selectElements: () => seats,
		readChosenSetupValue: () =>
			seats.findLast((row) => row.checked)?.value ?? "2",
		applySeatCount: (value) => calls.push(`seats ${value}`),
		applySelectedGame(game) {
			setupDialogElement.dataset.game = game;
			way.checked = false;
			for (const targetSeat of seats) targetSeat.checked = false;
		},
		findGameCard: (game) => game,
		applyAskedAreas: (areas) => calls.push(`areas ${areas.join(",")}`),
		showSetup: (page, game) => calls.push(`setup ${page} ${game}`),
		showRules: (game, opener) => calls.push(`rules ${game} ${opener}`),
		applySeatNameLabels: (name) => calls.push(`name ${name.value}`),
	};
	await runForestModules({
		paths: ["board-page.mjs", "features/setup/managers/address-opening.mjs"],
		source: "",
		sandbox: context,
		options: { skipInitializers: ["board-page.mjs"] },
	});
	const setupCalls = calls.slice();
	stepState.releaseFocus?.();
	return { setupCalls };
};

const games = ["last-card", "ladder", "collect", "flash"];
const dimensions = [
	"game",
	"rules",
	"dialog",
	"state",
	"screen",
	"step",
	"turn",
	"critter",
	"answers",
	"notice",
	"areas",
];
const seatValues = ["1", "2", "3", "4"];

async function startAddressOpening(
	query,
	{
		hash = "",
		saved = false,
		unsupported = false,
		hiddenSeats = [],
		hasSetup = true,
		hasWay = true,
		failedPart = false,
		historyState = null,
	} = {},
) {
	const routed = [],
		replaced = [],
		calls = [],
		errors = [];
	const address = new URLSearchParams(query);
	const main = { dataset: { screen: "opening" } };
	const table = { dataset: {} };
	const end = { dataset: {} };
	const store = { hidden: true },
		tabs = { hidden: true };
	const way = { checked: false };
	let releaseFocus,
		opening = true;
	const field = {
		value: "",
		focused: false,
		setAttribute(name, value) {
			this[name] = value;
		},
		focus() {
			this.focused = true;
		},
		setSelectionRange(start, finish) {
			this.selection = [start, finish];
		},
		closest() {
			return {
				classList: {
					add: (name) => calls.push(`hold ${name}`),
					remove: (name) => calls.push(`release ${name}`),
				},
			};
		},
		addEventListener(type, action) {
			if (type === "blur") releaseFocus = action;
		},
	};
	function seat(value) {
		return {
			value,
			checked: false,
			closest: () => ({ hidden: hiddenSeats.includes(value) }),
		};
	}
	const seats = seatValues.map(seat);
	const setupDialogElement = hasSetup
		? { dataset: { game: "last-card" } }
		: null;
	const location = { search: query, pathname: "/cloudforest/index.html", hash };
	const { setupCalls } = await prepareContext({
		address,
		main,
		table,
		end,
		setupDialogElement,
		location,
		hasSetup,
		historyState,
		replaced,
		calls,
		store,
		tabs,
		routed,
		unsupported,
		saved,
		failedPart,
		errors,
		field,
		seats,
		hasWay,
		way,
		stepState: {
			get opening() {
				return opening;
			},
			set opening(value) {
				opening = value;
			},
			get releaseFocus() {
				return releaseFocus;
			},
		},
	});
	return {
		routed,
		replaced,
		address,
		main,
		table,
		end,
		store,
		tabs,
		way,
		field,
		calls,
		setupCalls,
		errors,
		checked: seats
			.filter((targetSeat) => targetSeat.checked)
			.map((targetSeat) => targetSeat.value),
	};
}

it("drops only the invalid game parameter", async () => {
	const issued = await startAddressOpening(
		"game=unknown&state=choose&sound=off",
		{
			hash: "#anchor",
		},
	);
	assert.deepEqual(issued.routed, [
		{ gameId: "last-card", playView: true, screen: null },
	]);
	assert.deepEqual(issued.replaced, [
		"/cloudforest/index.html?state=choose&sound=off#anchor",
	]);
	assert.equal(String(issued.address), "state=choose&sound=off");
});

for (const game of games) {
	it(`opens the old ${game} review at its canonical pause URL`, async () => {
		const prefix = game === "last-card" ? "" : `game=${game}&`;
		const issued = await startAddressOpening(
			`${prefix}state=abandon&sound=off`,
			{
				saved: true,
				hash: "#anchor",
			},
		);
		assert.deepEqual(issued.replaced, [
			`/cloudforest/index.html?${prefix}state=paused&sound=off#anchor`,
		]);
		assert.deepEqual(issued.routed, [
			{ gameId: game, playView: true, screen: null },
		]);
		assert.equal(issued.address.get("state"), "paused");
	});
}

it("routes a supported game, the end view and a plain saved game to the table", async () => {
	for (const game of games) {
		const issued = await startAddressOpening(`game=${game}&state=question`, {
			saved: true,
		});
		assert.deepEqual(issued.routed, [
			{ gameId: game, playView: true, screen: null },
		]);
		assert.deepEqual(issued.replaced, []);
		assert.deepEqual(issued.calls, ["release data-opening-table"]);
	}
	assert.deepEqual((await startAddressOpening("screen=end")).routed, [
		{ gameId: "last-card", playView: false, screen: "end" },
	]);
	assert.deepEqual((await startAddressOpening("", { saved: true })).calls, [
		"release data-opening-table",
	]);
});

it("opens the catalogue once on deliberate return, even while the old save is durable", async () => {
	const issued = await startAddressOpening("", {
		saved: true,
		historyState: { forestEndedTable: true },
	});
	assert.deepEqual(issued.routed, []);
	assert.equal(issued.main.dataset.screen, "setup");
	assert.equal(issued.store.hidden, false);
	assert.deepEqual(issued.calls, [
		"grow",
		"twinkle",
		"release data-opening-table",
		"focus setup-heading",
	]);
});

it("opens About from its query or fragment and leaves it closed on ordinary arrival", async () => {
	assert.deepEqual((await startAddressOpening("dialog=about")).calls, [
		"about",
		"release data-opening-table",
	]);
	assert.deepEqual((await startAddressOpening("", { hash: "#about" })).calls, [
		"about",
		"release data-opening-table",
	]);
	const plain = await startAddressOpening("");
	assert.deepEqual(plain.calls, [
		"wrap names",
		"seats 2",
		"grow",
		"twinkle",
		"release data-opening-table",
	]);
	assert.equal(plain.main.dataset.screen, "setup");
	assert.equal(plain.way.checked, false);
});

it("opens the addressed setup step, game, allowed seats and areas", async () => {
	for (const [query, page, seats] of [
		["step=2", "setup 1 last-card", "2"],
		["step=3&game=ladder&areas=storage", "setup 2 ladder", "2"],
		["step=2&seats=1", "setup 1 last-card", "1"],
		["step=2&seats=4", "setup 1 last-card", "4"],
		["step=2&seats=5", "setup 1 last-card", "2"],
		["screen=setup&state=small", "setup 1 last-card", "4"],
	]) {
		const opened = await startAddressOpening(query);
		assert.ok(opened.calls.includes(page), query);
		assert.ok(opened.calls.includes(`seats ${seats}`), query);
		assert.ok(opened.calls.includes("load storage"), query);
		assert.equal(opened.main.dataset.screen, "setup", query);
		const seatParam = new URLSearchParams(query).get("seats");
		const seatAttribute = seatValues.includes(seatParam)
			? seatParam
			: undefined;
		assert.deepEqual(
			[
				opened.main.dataset.seats,
				opened.table.dataset.seats,
				opened.end.dataset.seats,
			],
			[seatAttribute, seatAttribute, seatAttribute],
			query,
		);
	}
	const hidden = await startAddressOpening("step=2&seats=4", {
		hiddenSeats: ["4"],
	});
	assert.deepEqual(hidden.checked, []);
	assert.equal(hidden.calls.includes("seats 2"), true);
	assert.ok(
		(await startAddressOpening("step=3&areas=storage")).calls.includes(
			"areas storage",
		),
	);
	assert.ok(
		!(await startAddressOpening("step=1")).calls.some((call) =>
			call.startsWith("setup "),
		),
	);
});

it("keeps unsupported play and end addresses out of setup, and opens no rules on the game page, whose rules have pages of their own", async () => {
	for (const query of [
		"game=flash&state=question&seats=3",
		"screen=end&game=flash",
	]) {
		const unavailable = await startAddressOpening(query, {
			unsupported: true,
		});
		assert.deepEqual(unavailable.calls, [
			"grow",
			"twinkle",
			"release data-opening-table",
		]);
	}
	const reading = await startAddressOpening("rules=collect");
	assert.ok(
		!reading.calls.some((call) => call.startsWith("rules")),
		reading.calls.join(),
	);
});

it("applies the Say mode to an explicit or shown setup and tolerates a missing setup", async () => {
	for (const query of ["step=2&answers=aloud", "step=2&state=shown"]) {
		const addressed = await startAddressOpening(query);
		assert.equal(addressed.way.checked, true, query);
		assert.equal(addressed.table.dataset.answers, "aloud", query);
	}
	assert.equal((await startAddressOpening("step=2")).way.checked, false);
	const withoutSetup = await startAddressOpening("answers=aloud", {
		hasSetup: false,
	});
	assert.equal(withoutSetup.table.dataset.answers, "aloud");
	assert.equal(withoutSetup.main.dataset.screen, "opening");
	assert.deepEqual(withoutSetup.errors, []);
	assert.deepEqual(
		(await startAddressOpening("step=2&answers=aloud", { hasWay: false }))
			.errors,
		[],
	);
});

it("sets only the requested notice", async () => {
	assert.ok(
		(await startAddressOpening("notice=1")).calls.includes("lost game"),
	);
	for (const [query, store, tabs] of [
		["notice=unavailable", false, true],
		["notice=tabs", true, false],
		["", true, true],
	]) {
		const addressed = await startAddressOpening(query);
		assert.deepEqual(
			[addressed.store.hidden, addressed.tabs.hidden],
			[store, tabs],
		);
	}
});

it("focuses and wraps the sample name only in the named Your table fixture and releases its focus", async () => {
	const named = await startAddressOpening("step=2&state=naming");
	assert.equal(named.field.value, "Sample Name");
	assert.equal(named.field.focused, true);
	assert.deepEqual(named.field.selection, [11, 11]);
	assert.ok(named.setupCalls.includes("hold is-focus"));
	assert.ok(named.calls.includes("release is-focus"));
	for (const query of ["step=2", "step=3&state=naming", "step=3"]) {
		assert.equal(
			(await startAddressOpening(query)).field.focused,
			false,
			query,
		);
	}
});

it("releases startup when a requested part fails", async () => {
	const failed = await startAddressOpening("step=3", { failedPart: true });
	assert.deepEqual(failed.errors, ["deck did not load"]);
	assert.equal(failed.calls.at(-1), "release data-opening-table");
	assert.ok(!failed.calls.some((call) => call.startsWith("setup ")));
});
