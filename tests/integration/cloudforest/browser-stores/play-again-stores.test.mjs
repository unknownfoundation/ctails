// What the browser stores keep when a replacement is committed and when Play again opens setup.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";
import { buildEndPrompt as endPrompt } from "../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate as afterClick } from "node:timers/promises";
import { readEnding } from "../../../../src/cloudforest/features/ending/views/ending-summary.mjs";
import {
	storeFixture,
	storeSnapshot,
	storedSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

import {
	current,
	flashKey,
	ladderKey,
	ids,
	seats,
	draft,
	engine,
	startInputs,
	defaults,
	newKeeper,
	visit,
	active,
	finished,
	finish,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import "../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import "../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import "../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../../src/cloudforest/features/about/about-sheet.mjs";
import "../../../../src/cloudforest/features/about/about-adapter.mjs";
import "../../../../src/cloudforest/features/setup/managers/setup.mjs";
import "../../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../../src/cloudforest/features/ending/views/ending-report.mjs";

const assertClearedGamePreferences = (store, table) => {
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);
	assert.deepEqual(visit(store).preferences.read(), {
		names: ["Ada", "Lin"],
		table,
	});
};

const prepareStorePlayPreferencesVisit = async () => {
	const { store, play, preferences } = visit();
	const choices = { ...draft, names: ["Ada", "Lin"] };
	await play.start(choices);
	await finish(play);
	const setups = [],
		destinations = [],
		pageErrors = [];
	const ignorePresentation = () => undefined;
	function endButton() {
		const button = new EventTarget();
		button.addEventListener("click", (event) => button.onclick?.(event));
		return button;
	}
	const again = endButton(),
		other = endButton();
	function dialog() {
		return Object.assign(new EventTarget(), {
			hidden: true,
			open: false,
			dataset: {},
			classList: { remove: ignorePresentation },
			showModal() {
				this.open = true;
			},
			close() {
				this.open = false;
			},
		});
	}
	const set = dialog(),
		rules = dialog();
	const elements = new Map([
		["set", set],
		["rules", rules],
		["end-again", again],
		["end-other", other],
		["start", {}],
	]);
	const fields = new Map(
		[
			".end-time",
			".end-owl",
			".end-winner",
			".end-game",
			".end-places",
			".end-misses",
			".missed",
			".end-collect",
			".set-mark use",
			".set-game",
			".set-of",
			".set-pages",
			".set-next",
			".rules-body",
			".rules-owl",
			".r-deck",
			".r-close",
			"span",
			".r-title",
			".r-play",
		].map((selector) => [
			selector,
			{
				dataset: {},
				style: { setProperty: ignorePresentation },
				classList: { toggle: ignorePresentation },
				append: ignorePresentation,
				setAttribute: ignorePresentation,
				toggleAttribute: ignorePresentation,
				replaceChildren: ignorePresentation,
			},
		]),
	);
	const main = { dataset: {} };
	return {
		store,
		play,
		preferences,
		choices,
		setups,
		destinations,
		pageErrors,
		ignorePresentation,
		again,
		other,
		set,
		rules,
		elements,
		fields,
		main,
	};
};

const checkPaintEndingVisibility = async ({
	preferences,
	play,
	main,
	ignorePresentation,
	elements,
	fields,
	setups,
	pageErrors,
	destinations,
	again,
}) => {
	const paintEndingVisibility = runForestModules({
		paths: [
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/setup/managers/setup.mjs",
			"features/ending/managers/award-timing.mjs",
			"features/ending/managers/ending.mjs",
			"features/ending/views/ending-report.mjs",
		],
		source: `
      playing = finishedTable;
      paintEndGroup = () => null;
      paintSetupPrompt = ignorePresentation;
      applySetupPresentation = () => 0;
      tablePosition => {tableScene={endOwl:endPrompt(tablePosition,gameData.shared.owlVariants)}; return showPlayReport(tablePosition,false);};
    `,
		sandbox: {
			GAME: { collect: "collect" },
			GAME_LAST_CARD: "last-card",
			endPrompt,
			isMotionBusy: false,
			lastCardGame: null,
			collectGame: null,
			tableSettingsStore: preferences,
			finishedTable: play,
			END_AGAIN: "end-again",
			END_OTHER: "end-other",
			END_HEADING: "end-heading",
			seatsParameter: "seats",
			START: "start",
			SET_NEXT: ".set-next",
			RESUME_CONTROL: ".r-play",
			soundOn: false,
			gameData: {
				offers: { flash: { seats: ALL_SEAT_COUNTS, ways: ["aloud"] } },
				shared: { owlVariants: { "ended.board-empty": ["Finished."] } },
			},
			main,
			setup: null,
			aboutDialog: null,
			table: { dataset: {} },
			end: { dataset: {}, classList: { remove: ignorePresentation } },
			readEnding,
			tableSeats: seats.map(({ id }) => ({ dataset: { seat: id } })),
			readNameOf: (seat) => seat.dataset.seat,
			formatTableClock: ignorePresentation,
			resolveOwlPrompt: ignorePresentation,
			owlText: ignorePresentation,
			buildOwlLineParts: () => [],
			buildSeededRandom: ignorePresentation,
			OWL_SEED_OFFSET: 0,
			focusPlay: ignorePresentation,
			formatWord: (key) => key,
			formatGameName: (id) => id,
			pageDocument: {
				addEventListener: ignorePresentation,
				getElementById: (id) => elements.get(id) ?? null,
			},
			window: {
				addEventListener: ignorePresentation,
				scrollTo: ignorePresentation,
			},
			stackedArrangement: { addEventListener: ignorePresentation },
			findElement: (selector) => fields.get(selector) ?? null,
			selectElements: () => [],
			bindKeyAction: ignorePresentation,
			DRAW_ANIMAL_IMAGE: "img",
			NAME_INPUT: "name",
			loadAnswerIndex: ignorePresentation,
			loadTableStyles: ignorePresentation,
			loadDecks: ignorePresentation,
			loadPart: ignorePresentation,
			tableResources: ignorePresentation,
			clearPartError: ignorePresentation,
			isOutsideSheet: () => false,
			showAreasLine: ignorePresentation,
			focusQuiet: ignorePresentation,
			applyFocusReturn: ignorePresentation,
			play: ignorePresentation,
			ignorePresentation,
			applyRestoredSettings: (game, _allowed, position) =>
				setups.push({ game, position }),
			readPageNotices: () => ({ withdraw: ignorePresentation }),
			startGame: ignorePresentation,
			showPartError: (error) => pageErrors.push(error),
			showGameProblem: (error) => pageErrors.push(error),
			location: { assign: (destination) => destinations.push(destination) },
		},
	});
	await paintEndingVisibility(play.table);
	assert.equal(main.dataset.screen, "end");

	assert.equal(
		again.dispatchEvent(new Event("click", { cancelable: true })),
		false,
		"Play again handles the click",
	);
	await afterClick();
};

const checkDeepequal = async ({
	pageErrors,
	rules,
	set,
	setups,
	choices,
	store,
	other,
	destinations,
}) => {
	assert.deepEqual(pageErrors, []);
	assert.equal(rules.open, false);
	assert.equal(set.open, true);
	assert.equal(set.dataset.page, "1");
	assert.equal(set.dataset.game, "flash");
	assert.deepEqual(setups, [{ game: "flash", position: choices }]);
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);

	assert.equal(
		set.dispatchEvent(new Event("cancel", { cancelable: true })),
		false,
		"setup handles dismissal",
	);
	assert.equal(set.open, false);
	assertClearedGamePreferences(store, choices);

	assert.equal(
		other.dispatchEvent(new Event("click", { cancelable: true })),
		false,
		"game choice handles the click",
	);
	await afterClick();

	assert.deepEqual(pageErrors, []);
	assert.deepEqual(destinations, ["index.html"]);
	assertClearedGamePreferences(store, null);
};

startPageInputs();

const ALL_SEAT_COUNTS = [1, 2, 3, 4];

it("commits a replacement in pointer order and leaves the prior game on failure", () => {
	const store = storeFixture();
	const old = { ...engine.start(draft, startInputs).table, game: "ladder" };
	storeSnapshot(store, old);
	const keeper = newKeeper(store, () => true);
	const before = store.writes.length;
	const next = keeper.start({
		engine,
		draft,
		inputs: {
			...startInputs,
			tableId: "replacement",
		},
	});
	assert.equal(next.table?.tableId, "replacement");
	assert.deepEqual(store.writes.slice(before), [flashKey, current, ladderKey]);
});

it("a new setup uses defaults and remembers typed names by slot", async () => {
	const { preferences } = await active();
	assert.deepEqual(preferences.buildNewTableSettings(defaults), {
		...defaults,
		names: draft.names,
	});
});

it("a new game keeps the recorded right IDs", async () => {
	const table = visit();
	for (const id of ids) table.history.saveAnsweredId("one", id);
	await table.play.start(draft);
	assert.deepEqual(table.history.buildAnsweredIds("one"), ids);
});

it("Play again opens setup without a checkpoint and Start commits a fresh position", async () => {
	const { store, preferences } = await finished();
	const again = preferences.read().table;
	assert.equal(store.getItem(current), null);
	const newTable = visit(store, engine, "replay");
	await newTable.play.start(again);
	assert.equal(storedSnapshot(store).tableId, "replay");
});

it("Play again reads the finished table’s seats, typed names and chosen settings", async () => {
	const { preferences } = await finished();
	assert.deepEqual(preferences.read().table, draft);
});

it("leaving Play again setup before Start retains both seat names and creates no save", async () => {
	const {
		store,
		play,
		preferences,
		choices,
		setups,
		destinations,
		pageErrors,
		ignorePresentation,
		again,
		other,
		set,
		rules,
		elements,
		fields,
		main,
	} = await prepareStorePlayPreferencesVisit();
	await checkPaintEndingVisibility({
		preferences,
		play,
		main,
		ignorePresentation,
		elements,
		fields,
		setups,
		pageErrors,
		destinations,
		again,
	});

	await checkDeepequal({
		pageErrors,
		rules,
		set,
		setups,
		choices,
		store,
		other,
		destinations,
	});
});

it("Play again keeps the right IDs even with a full history", async () => {
	const { store, preferences, history } = await finished();
	for (const id of ids) history.saveAnsweredId("one", id);
	await visit(store, engine, "again").play.start(preferences.read().table);
	assert.equal(visit(store).history.buildAnsweredIds("one").length, ids.length);
});
