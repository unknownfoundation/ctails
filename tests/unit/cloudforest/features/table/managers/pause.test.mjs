// Exercise Forest’s pause, resume and visibility handlers for live tables.
import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { RULES_DEPARTURE } from "../../../../../../src/cloudforest/consts/table-address.mjs";
import {
	bindAbout,
	startAboutSheet,
} from "../../../../../../src/cloudforest/features/about/about-sheet.mjs";
import {
	bindPauseOwlKeyAction,
	showEndConfirmation,
	showRulesFromTable,
	startAfterRules,
} from "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import { onTablePress } from "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import { tablePauseFocus } from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import {
	bindTablePainting,
	startTablePainting,
} from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import {
	bindTableVisibility,
	bindTableSessionActions,
} from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { bindKeyboard } from "../../../../../../src/shared/keyboard/keyboard.mjs";
import { act } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import {
	OWL_LOOK_MS,
	OWL_WAKE_LINES,
	probePauseCover,
	WAKES,
} from "../../../../../fixtures/cloudforest/pause-cover-probe.mjs";

const UNAVAILABLE_CONTROL_PATTERN = /Unavailable control/;

const PLAY_ON_PROMPT_PATTERN = /Tap the table to Play on/;

it("leaves the table unchanged when a tab has no game to pause", async (test) => {
	const { page } = setup("", test);
	page.documentElement.classList.replace = () => undefined;
	globalThis.window = Object.assign(new EventTarget(), globalThis.window);
	bindTablePainting({ observeViewportResize: () => undefined });
	startTablePainting();
	page.hidden = true;
	globalThis.window.dispatchEvent(new Event("pagehide"));
	await setImmediate();
	assert.equal(page.getElementById("table").dataset.cover, "");
});

for (const firstReleased of ["away", "sleep"])
	it(
		"keeps End game disabled while away or sleep covers the table, releasing " +
			firstReleased +
			" first",
		async (test) => {
			const { page, play } = await probePauseCover(test);
			const endGame = page.querySelector('[data-paused-tool="end"]'),
				leave = page.getElementById("leave");
			const actions = { away: "hide", sleep: "sleep", pause: "pause" };
			const releases = { away: "visible", sleep: "wake", pause: "resume" };
			const covers = ["pause", "away", "sleep"];
			for (const reasons of [
				["away"],
				["sleep"],
				["away", "sleep"],
				covers,
				covers.filter((cover) => cover !== firstReleased),
			]) {
				for (const cover of ["away", "sleep", "pause"])
					if (play.table.covers.includes(cover))
						await act(play, releases[cover]);
				for (const cover of reasons) await act(play, actions[cover]);
				assert.equal(endGame.disabled, true, reasons.join("+"));
				const before = play.table.tableId;
				await assert.rejects(endGame.click(), UNAVAILABLE_CONTROL_PATTERN);
				assert.equal(play.table.tableId, before);
				assert.equal(play.table.endReason, null);
				await showEndConfirmation();
				assert.equal(leave.open, false, reasons.join("+"));
				assert.equal(tablePauseFocus, null, reasons.join("+"));
			}
			for (const cover of [...play.table.covers])
				if (cover !== "pause") await act(play, releases[cover]);
			assert.deepEqual(play.table.covers, ["pause"]);
			assert.equal(endGame.disabled, false, "plain Pause");
			await showEndConfirmation();
			assert.equal(leave.open, true);
			assert.equal(tablePauseFocus.control, page.getElementById("over"));
		},
	);

it("sends Pause and then Play on from the table button to the live game", async (test) => {
	const { page, play, table } = await probePauseCover(test);
	bindTableSessionActions({ startAfterRules, isSetupReview: () => false });
	const press = () =>
		onTablePress({
			button: 0,
			target: page.getElementById("pause"),
			stopImmediatePropagation: () => undefined,
			preventDefault: () => undefined,
		});
	await press();
	assert.deepEqual(play.table.covers, ["pause"]);
	assert.equal(table.dataset.cover, "paused");
	await press();
	assert.deepEqual(play.table.covers, []);
	assert.equal(table.dataset.cover, "");
});

it("hands hiding and returning to the tab to the live game", async (test) => {
	const { page, play, table } = await probePauseCover(test);
	page.documentElement.classList.replace = () => undefined;
	bindAbout({
		isOpeningBlocked: () => false,
	});
	bindTableSessionActions({ startAfterRules, isSetupReview: () => false });
	startAboutSheet();
	bindTableVisibility();
	page.hidden = true;
	page.fire("visibilitychange");
	await setImmediate();
	assert.ok(play.table.covers.includes("away"));
	assert.equal(table.dataset.cover, "away");
	page.hidden = false;
	page.fire("visibilitychange");
	await setImmediate();
	assert.ok(!play.table.covers.includes("away"));
});

for (const event of ["resume", "pageshow", "visibilitychange"]) {
	for (const refusesHistory of [false, true]) {
		it(
			"on " +
				event +
				(refusesHistory
					? ", warns once without showing a notice when return from Rules is refused"
					: ", resumes the table on return from Rules"),
			async (test) => {
				const { page, play, notices } = await probePauseCover(test);
				const { tableId } = play.table;
				const refusal = new DOMException("History refused", "SecurityError");
				await act(play, "pause");
				await act(play, event === "resume" ? "sleep" : "hide");
				const history = {
					state: { [RULES_DEPARTURE]: tableId, preserved: true },
					replaceState(state) {
						if (refusesHistory) throw refusal;
						this.state = { ...state };
					},
				};
				globalThis.window.history = history;
				const warnings = [];
				test.mock.method(console, "error", (...warning) =>
					warnings.push(warning),
				);
				page.documentElement.classList.replace = () => undefined;
				bindAbout({
					isOpeningBlocked: () => false,
				});
				startAboutSheet();
				bindTableVisibility();
				bindTableSessionActions({
					startAfterRules,
					isSetupReview: () => false,
				});
				bindTablePainting({ observeViewportResize: () => undefined });
				startTablePainting();
				page.hidden = false;
				if (event === "pageshow")
					window.dispatchEvent(
						Object.assign(new Event(event), { persisted: true }),
					);
				else page.fire(event);
				await setImmediate();
				assert.equal(notices.plate.matches(":popover-open"), false);
				assert.deepEqual(
					warnings,
					refusesHistory
						? [["Could not resume the table after Rules", refusal]]
						: [],
				);
				assert.deepEqual(play.table.covers, refusesHistory ? ["pause"] : []);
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

const position = (covers) => ({
	covers,
	seed: 4,
	completedTurns: 0,
	tableId: "t1",
});

it("covers the table with the reason that holds it, and says why only for a slept table or one that came back", async (test) => {
	const { pause, table, reason } = await probePauseCover(test);
	for (const [covers, painted, message] of [
		[["pause"], "paused", null],
		[["away"], "away", null],
		[["sleep"], "slept", "cover.slept"],
		[["pause", "away", "sleep"], "slept", "cover.slept"],
	]) {
		await pause.applyPlayCover(position(covers));
		assert.equal(table.dataset.cover, painted);
		assert.equal(reason.hidden, !message);
		if (message) assert.equal(reason.dataset.label, message);
		await pause.applyPlayCover(position([]));
	}
	await pause.applyPlayCover(position(["pause"]), "visible");
	await pause.applyPlayCover(position([]));
	assert.equal(table.dataset.cover, "");
	await pause.applyPlayCover(position(["pause"]), "visible");
	assert.equal(table.dataset.cover, "back");
	assert.equal(reason.dataset.label, "cover.back");
});

it("shows and hides the cover window once for a run of covered positions, and stops the owl when it hides", async (test) => {
	const { pause, log, art, bubble } = await probePauseCover(test);
	const windows = () => log.filter(([name]) => name === "window");
	await pause.applyPlayCover(position(["pause"]));
	await pause.applyPlayCover(position(["pause", "away"]));
	assert.deepEqual(windows(), [["window", true]]);
	assert.deepEqual(
		log.filter(([name]) => name === "focus"),
		[["focus", "heading"]],
	);
	await art.querySelector(".pause-owl").fire("click");
	assert.equal(art.dataset.owlMood, "wake");
	await pause.applyPlayCover(position([]));
	assert.deepEqual(windows(), [
		["window", true],
		["window", false],
	]);
	assert.equal(art.dataset.owlMood, undefined);
	assert.equal(bubble.textContent, "");
});

it("wakes the owl with a line of its wake mood that never repeats the last, plays its cue only with sound on, and lets it go after its look", async (test) => {
	for (const isSoundOn of [false, true]) {
		const { pause, log, tasks, art, bubble } = await probePauseCover(test, {
			isSoundOn,
		});
		await pause.applyPlayCover(position(["pause"]));
		log.length = 0;
		const lines = [];
		for (let wake = 0; wake < WAKES; wake++) {
			await art.querySelector(".pause-owl").fire("click");
			assert.equal(art.dataset.owlMood, "wake");
			lines.push(bubble.textContent);
		}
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
		look.callback();
		assert.equal(art.dataset.owlMood, undefined);
		assert.equal(bubble.textContent, "");
		assert.equal(tasks.length, tasksBefore + 1, "the next peek is scheduled");
	}
});

it("Enter on a focused End game control belongs to the button", async (test) => {
	const { page, play, art } = await probePauseCover(test);
	await act(play, "pause");
	bindKeyboard(
		[],
		[{ keys: ["Enter"], action: "wakePauseOwl" }],
		bindPauseOwlKeyAction,
	);
	const end = page.querySelector('[data-paused-tool="end"]');
	const press = (target) => {
		let prevented = false;
		const event = {
			key: "Enter",
			target,
			preventDefault: () => {
				prevented = true;
			},
		};
		for (const listener of page.listeners.get("keydown")) listener(event);
		return prevented;
	};
	end.focus();
	assert.equal(press(end), false);
	assert.equal(art.dataset.owlMood, undefined);
	await onTablePress({
		button: 0,
		target: end,
		stopImmediatePropagation: () => undefined,
		preventDefault: () => undefined,
	});
	assert.equal(play.table.endReason, "abandon");
	assert.equal(art.dataset.owlMood, undefined);
});

it("End game from active play shows the safe action first, with its focus and two leaving choices", async (test) => {
	const { page } = await probePauseCover(test);
	await onTablePress({
		button: 0,
		target: page.getElementById("over"),
		stopImmediatePropagation: () => undefined,
		preventDefault: () => undefined,
	});
	const leave = page.getElementById("leave");
	assert.equal(leave.querySelector("h2").textContent, "End the game?");
	assert.equal(leave.open, true);
	assert.deepEqual(
		leave
			.querySelectorAll("button,a")
			.map((button) => button.textContent.trim()),
		["Keep playing", "Restart game", "Leave"],
	);
	assert.equal(page.activeElement.textContent.trim(), "Keep playing");
});

it("End game selects the leave line from the seeded table prompt", async (test) => {
	const { page, play } = await probePauseCover(test, {
		query: "step=3&seed=9",
	});
	assert.equal(play.table.seed, 9);
	assert.equal(play.table.completedTurns, 0);
	await showEndConfirmation();

	assert.equal(
		page.getElementById("leave-owl").textContent,
		"The game waits on you. Keep playing or end it.",
	);
});

it("pressing the cover outside its owl and tools plays on", async (test) => {
	const { cover, play, table } = await probePauseCover(test);
	bindTableSessionActions({ startAfterRules, isSetupReview: () => false });
	await act(play, "pause");
	assert.equal(table.dataset.cover, "paused");
	assert.match(cover.textContent, PLAY_ON_PROMPT_PATTERN);
	await cover.fire("click");
	assert.deepEqual(play.table.covers, []);
	assert.equal(table.dataset.cover, "");
});

it("Rules holds both clocks for a minute and Back resumes the same question with 1:20 left", async (test) => {
	let now = 0;
	test.mock.method(performance, "now", () => now);
	const { play } = await probePauseCover(test);
	bindTableSessionActions({ startAfterRules, isSetupReview: () => false });
	window.history = {
		state: null,
		replaceState(state) {
			this.state = state;
		},
	};
	const addresses = [];
	test.after(() => Reflect.deleteProperty(globalThis, "location"));
	globalThis.location = { assign: (address) => addresses.push(address) };
	await play.applyPlayAction(
		play.actions().find((action) => action.type === "play"),
	);
	play.applyQuestionShown(play.table);
	now = 40_000;
	const question = structuredClone(play.table.question);
	await showRulesFromTable(
		"https://example.test/cloudforest/rules-ladder.html",
	);
	assert.deepEqual(addresses, [
		"https://example.test/cloudforest/rules-ladder.html",
	]);
	assert.equal(play.table.answerLeftMs, 80_000);
	const gameTime = play.table.activeMs;
	now += 60_000;
	await startAfterRules();
	assert.deepEqual(play.table.question, question);
	assert.equal(play.table.answerLeftMs, 80_000);
	assert.equal(play.table.activeMs, gameTime);
	assert.deepEqual(play.table.covers, []);
});
