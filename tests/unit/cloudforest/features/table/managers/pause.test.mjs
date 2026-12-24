// Exercise Forest’s pause, resume and visibility handlers for live and review tables.
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/about/about-sheet.mjs";
import "../../../../../../src/cloudforest/features/about/about-adapter.mjs";
import "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { RULES_DEPARTURE } from "../../../../../../src/cloudforest/board-page.mjs";
import {
	OWL_LOOK_MS,
	OWL_WAKE_LINES,
	probePauseCover,
	WAKES,
} from "../../../../../fixtures/cloudforest/pause-cover-probe.mjs";
import { EventEmitter } from "node:events";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";

function element(dataset = {}) {
	const events = new EventEmitter();
	return {
		dataset,
		addEventListener: events.on.bind(events),
		dispatch: events.emit.bind(events),
	};
}

function question(playing, { history, notices, warnings } = {}) {
	const pageDocument = element();
	const pageWindow = { ...element(), history };
	const table = element({ game: "ladder", gameState: "question" });
	const rules = element();
	const nodes = { dim: element(), rules, clear: element() };
	pageDocument.documentElement = { classList: { replace: () => undefined } };
	pageDocument.getElementById = (id) => nodes[id];
	const noop = () => undefined;
	runForestModules({
		paths: [
			"features/table/managers/pause.mjs",
			"features/about/about-sheet.mjs",
			"features/about/about-adapter.mjs",
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
		],
		source: "",
		sandbox: {
			bindKeyAction: noop,
			bindKeyboardInput: noop,
			LEAVE_DIALOG: "#leave",
			PAUSE_ART: ".pause-art",
			playing,
			pageDocument,
			table,
			isMotionBusy: false,
			window: pageWindow,
			RULES_DEPARTURE,
			stackedArrangement: element(),
			main: { dataset: { screen: "play" } },
			GAME_LAST_CARD: "last-card",
			lastCardGame: {},
			collect: {},
			ladder: {},
			flash: {},
			findElement: () => null,
			selectElements: () => [],
			COVER_PAUSED: "paused",
			HAND_TOGGLE: ".hand-toggle",
			STATE_QUESTION: "question",
			PAUSE_CONTROLS: "#pause",
			RULES_OPEN: "rules-open",
			PAUSE_RULES: '[data-paused-tool="rules"]',
			RESUME_CONTROL: '[data-go="resume"]',
			CREATURE_SELECTOR: ".critter",
			DECK_STACK: ".deck",
			END_GAME: "over",
			PAUSE_END: "[data-paused-tool=end]",
			isSetupReviewActive: false,
			bindReadingSheet: noop,
			soundOn: false,
			paintLanternPressed: noop,
			release: noop,
			applyFocusReturn: noop,
			applyStoredTableFocus: noop,
			console: {
				error(...warning) {
					warnings?.push(warning);
				},
			},
			showGameProblem(error) {
				if (!notices) throw error;
				notices.push(error);
			},
		},
	});
	return { pageDocument, pageWindow, table, rules };
}

function liveTable(covers = []) {
	const sent = [];
	const actions = ["pause", "resume", "hide", "visible"].map((type) => ({
		type,
	}));
	const playing = {
		table: { covers },
		actions: () => actions,
		applyPlayAction(action) {
			sent.push(action.type);
			return Promise.resolve();
		},
		applyVisibility(hidden) {
			sent.push(hidden);
			return Promise.resolve();
		},
	};
	return { ...question(playing), sent };
}

for (const firstReleased of ["away", "sleep"])
	it(
		"keeps End game disabled while away or sleep covers the table, releasing " +
			firstReleased +
			" first",
		async () => {
			const covers = ["pause", "away", "sleep"];
			const position = { covers, seed: 1, completedTurns: 0 };
			const noop = () => undefined;
			const endingFocus = [];
			const endGame = { disabled: false };
			const leave = {
				addEventListener: noop,
				querySelector: () => ({}),
				showModal() {
					this.open = true;
				},
				open: false,
			};
			const nodes = { leave, "leave-owl": {} };
			const elements = {
				"#cover": { addEventListener: noop, removeAttribute: noop },
				'[data-paused-tool="end"]': endGame,
				".pause-reason": { dataset: {} },
				".pause-art": { dataset: {} },
				".pause-bubble": {},
			};
			const { paintPlayCover, showEndConfirmation } = runForestModules({
				paths: ["features/table/managers/pause.mjs"],
				source: "bindPauseCover(); ({ paintPlayCover, showEndConfirmation })",
				sandbox: {
					playing: {
						table: position,
						actions: () => [{ type: "abandon" }],
					},
					ABANDON: "abandon",
					COVER_PAUSED: "paused",
					COVER_SLEPT: "slept",
					isPauseShown: true,
					pageDocument: { getElementById: (id) => nodes[id] },
					findElement: (selector) => elements[selector],
					table: { dataset: {}, removeAttribute: noop },
					window: { history: {}, clearTimeout: noop },
					gameData: {
						shared: { owlVariants: { "cover.leave": ["End game?"] } },
					},
					formatWord: String,
					paintLanternPressed: noop,
					applyTableHold: noop,
					applyStoredEndingFocus: (control) => endingFocus.push(control),
					applyFocusReturn: noop,
					applyPlayWake: noop,
				},
				options: { skipInitializers: ["features/table/managers/pause.mjs"] },
			});
			for (const reasons of [
				["away"],
				["sleep"],
				["away", "sleep"],
				covers,
				covers.filter((cover) => cover !== firstReleased),
			]) {
				position.covers = reasons;
				await paintPlayCover(position);
				assert.equal(endGame.disabled, true, reasons.join("+"));
				await showEndConfirmation();
				assert.equal(leave.open, false, reasons.join("+"));
				assert.equal(endingFocus.length, 0, reasons.join("+"));
			}
			position.covers = ["pause"];
			await paintPlayCover(position);
			assert.equal(endGame.disabled, false, "plain Pause");
			await showEndConfirmation();
			assert.equal(leave.open, true);
			assert.equal(endingFocus.length, 1);
		},
	);

it("sends Pause and then Play on from the table button to the live game", () => {
	const covers = [];
	const { pageDocument, table, sent } = liveTable(covers);
	const button = {
		matches: (selector) => selector.split(",").includes("#pause"),
		closest: () => null,
	};
	const click = {
		target: {
			closest: (selector) =>
				selector.startsWith(".c-dialog") || selector === "#page-notices"
					? null
					: button,
		},
		stopImmediatePropagation: () => undefined,
		preventDefault: () => undefined,
	};
	pageDocument.dispatch("click", click);
	assert.deepEqual(sent, ["pause"]);
	covers.push("pause");
	table.dataset.cover = "paused";
	pageDocument.dispatch("click", click);
	assert.deepEqual(sent, ["pause", "resume"]);
});

it("hands hiding and returning to the tab to the live game", () => {
	const { pageDocument, table, sent } = liveTable();
	pageDocument.hidden = true;
	pageDocument.dispatch("visibilitychange");
	assert.deepEqual(sent, [true]);
	assert.equal(table.dataset.cover, undefined);
	pageDocument.hidden = false;
	pageDocument.dispatch("visibilitychange");
	assert.deepEqual(sent, [true, false]);
});

for (const event of ["resume", "pageshow", "visibilitychange"]) {
	for (const refusesHistory of [false, true]) {
		it(
			"on " +
				event +
				(refusesHistory
					? ", warns once without showing a notice when return from Rules is refused"
					: ", resumes the table on return from Rules"),
			async () => {
				const tableId = "table";
				const refusal = new DOMException("History refused", "SecurityError");
				const history = {
					state: { [RULES_DEPARTURE]: tableId, preserved: true },
					replaceState(state) {
						if (refusesHistory) throw refusal;
						this.state = { ...state };
					},
				};
				const sent = [];
				const notices = [];
				const warnings = [];
				const playing = {
					table: { tableId, covers: ["pause"] },
					actions: () => [{ type: "wake" }, { type: "resume" }],
					applyPlayAction(action) {
						sent.push(action.type);
						return Promise.resolve();
					},
					applyVisibility(hidden) {
						sent.push(hidden);
						return Promise.resolve();
					},
				};
				const { pageDocument, pageWindow } = question(playing, {
					history,
					notices,
					warnings,
				});
				pageDocument.hidden = false;
				if (event === "pageshow")
					pageWindow.dispatch(event, { persisted: true });
				else pageDocument.dispatch(event);
				await setImmediate();
				assert.deepEqual(notices, []);
				assert.deepEqual(
					warnings,
					refusesHistory
						? [["Could not resume the table after Rules", refusal]]
						: [],
				);
				const beforeResume = event === "resume" ? "wake" : false;
				assert.deepEqual(
					sent,
					refusesHistory ? [beforeResume] : [beforeResume, "resume"],
				);
				assert.deepEqual(
					history.state,
					refusesHistory
						? { [RULES_DEPARTURE]: tableId, preserved: true }
						: { preserved: true },
				);
			},
		);
	}
}

it("leaves the table unchanged when a tab has no game to pause", () => {
	const { pageDocument, table } = question(null);
	pageDocument.hidden = true;
	pageDocument.dispatch("visibilitychange");
	assert.equal(table.dataset.cover, undefined);
});

const position = (covers) => ({
	covers,
	seed: 4,
	completedTurns: 0,
	tableId: "t1",
});
const coverLog = (log) =>
	log.filter(([name]) => name === "cover" || name === "reason");

it("covers the table with the reason that holds it, and says why only for a slept table or one that came back", async () => {
	const { pause, log } = probePauseCover();

	for (const [covers, painted, message] of [
		[["pause"], "paused", null],
		[["away"], "away", null],
		[["sleep"], "slept", "cover.slept"],
		[["pause", "away", "sleep"], "slept", "cover.slept"],
	]) {
		log.length = 0;
		await pause.paintPlayCover(position(covers));
		assert.deepEqual(coverLog(log), [
			["cover", painted],
			["reason", message],
		]);
		await pause.paintPlayCover(position([]));
	}
	await pause.paintPlayCover(position(["pause"]), "visible");
	log.length = 0;
	await pause.paintPlayCover(position([]));
	await pause.paintPlayCover(position(["pause"]), "visible");
	assert.deepEqual(coverLog(log), [
		["cover", ""],
		["cover", "back"],
		["reason", "cover.back"],
	]);
});

it("shows and hides the cover window once for a run of covered positions, and stops the owl when it hides", async () => {
	const { pause, log } = probePauseCover();
	const windows = () => log.filter(([name]) => name === "window");

	await pause.paintPlayCover(position(["pause"]));
	await pause.paintPlayCover(position(["pause", "away"]));
	assert.deepEqual(windows(), [["window", true]]);
	assert.deepEqual(
		log.filter(([name]) => name === "focus"),
		[["focus", "heading"]],
	);

	await pause.paintPlayCover(position([]));
	assert.deepEqual(windows(), [
		["window", true],
		["window", false],
	]);
	assert.ok(log.some(([name]) => name === "owl cleared"));
});

it("wakes the owl with a line of its wake mood that never repeats the last, plays its cue only with sound on, and lets it go after its look", async () => {
	for (const isSoundOn of [false, true]) {
		const { pause, log, tasks, handlers } = probePauseCover({ isSoundOn });
		await pause.paintPlayCover(position(["pause"]));
		log.length = 0;

		for (let wake = 0; wake < WAKES; wake++) handlers.wake();

		const lines = log
			.filter(([name]) => name === "owl")
			.map(([, , line]) => line);
		assert.equal(lines.length, WAKES);
		assert.ok(lines.every((line) => OWL_WAKE_LINES.includes(line)));
		assert.ok(lines.every((line, at) => at === 0 || line !== lines[at - 1]));
		assert.equal(
			log.some(([name]) => name === "played"),
			isSoundOn,
		);
		const look = tasks.at(-1);
		assert.equal(look.milliseconds, OWL_LOOK_MS);

		const tasksBefore = tasks.length;
		log.length = 0;
		look.callback();
		assert.deepEqual(log, [["owl cleared"]]);
		assert.equal(tasks.length, tasksBefore + 1, "the next peek is scheduled");
	}
});
