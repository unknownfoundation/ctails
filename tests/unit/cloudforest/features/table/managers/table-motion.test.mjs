// The browser owns animation time. Supply finish, pause and play receipts.
import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindPauseControls } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { bindSpokenWordField } from "../../../../../../src/cloudforest/adapters/script-words.mjs";
import { applyAfterPlayFocus } from "../../../../../../src/cloudforest/features/table/managers/after-play-focus.mjs";
import { startClockDisplay } from "../../../../../../src/cloudforest/features/table/managers/clock-display.mjs";
import { startOpeningLight } from "../../../../../../src/cloudforest/features/table/managers/opening-light.mjs";
import {
	bindQuestionWindow,
	bindQuestionWindowElements,
	startQuestionWindow,
} from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { applySceneSoundCues } from "../../../../../../src/cloudforest/features/table/managers/scene-sound.mjs";
import { bindSeats } from "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import { onTablePress } from "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import {
	applyPlayFocus,
	applyPointerPause,
	applyQuietFocus,
} from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import {
	bindTableAnimation,
	bindTableMotion,
	startOpeningDealMotion,
	startSlotFlights,
	startTableMotion,
	startTableMotionState,
	startTrackedMotion,
	tableMotionDone,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import {
	applyPlayingPosition,
	bindTablePainting,
	clearPreviousView,
	startTablePainting,
	tableScene,
} from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { applyHandArrival } from "../../../../../../src/cloudforest/features/table/managers/table-seat-painting.mjs";
import {
	applyPlayIntent,
	bindTableSessionActions,
} from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { chunks } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { dealFlights } from "../../../../../fixtures/cloudforest/deal-flights.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";
import { probePauseCover } from "../../../../../fixtures/cloudforest/pause-cover-probe.mjs";

const OPENING_DEAL_TOKENS = {
	"--dur-card-move": "900ms",
	"--dur-board-card": "600ms",
	"--dur-deal": "1200ms",
};
it("only a starting hand waits for the lantern before its dealt cards fly", async (test) => {
	for (const [kind, started, lights] of [
		["deal", true, true],
		["board-deal", true, false],
		["deal", false, false],
	]) {
		const lantern = Promise.withResolvers(),
			flights = [];
		let lighting = false;
		const cards = [{ id: "first" }, { id: "second" }];
		dealFlights({
			testContext: test,
			hands: kind === "deal" ? cards : [],
			board: kind === "board-deal" ? cards : [],
			onFlight: (record) => flights.push(record.id),
			tokens: OPENING_DEAL_TOKENS,
			motion: {
				applyHandArrival: () => undefined,
				startOpeningLight: () => {
					lighting = true;
					return lantern.promise;
				},
			},
		});
		const done = startOpeningDealMotion(
			cards.map(({ id }) => ({ kind, card: id })),
			{ started },
		);
		assert.equal(lighting, lights);
		if (lights) {
			assert.deepEqual(flights, []);
			lantern.resolve();
		}
		await done;
		assert.deepEqual(flights, ["first", "second"]);
	}
});
it("Flash board flights reach the face at 600 ms and hand deals at 900 ms", async (test) => {
	for (const [kind, duration] of [
		["board-deal", 600],
		["deal", 900],
	]) {
		const timings = [];
		dealFlights({
			testContext: test,
			hands: kind === "deal" ? [{ id: "card" }] : [],
			board: kind === "board-deal" ? [{ id: "card" }] : [],
			onFace: (_record, _frames, timing) => timings.push(timing),
			tokens: OPENING_DEAL_TOKENS,
		});
		await startSlotFlights({ ids: ["card"], kind });
		assert.equal(timings[0].duration, duration);
	}
});
it("every landing face stays transparent through its own delay and flight, including a clipped face", async (test) => {
	const masks = [],
		flights = [],
		hands = [{ id: "whole" }, { id: "clipped", box: { left: -10, right: 90 } }];
	dealFlights({
		testContext: test,
		hands,
		onFlight: (record, delay) => flights.push([record.id, delay]),
		onFace: (record, frames, timing) =>
			masks.push([record.id, frames.map((frame) => frame.opacity), timing]),
		tokens: { "--dur-card-move": "100ms", "--dur-deal": "200ms" },
	});
	await startSlotFlights({ ids: hands.map((card) => card.id), kind: "deal" });
	assert.deepEqual(
		masks.map(([id]) => id),
		["whole", "clipped"],
	);
	for (const [id, opacity, timing] of masks) {
		assert.deepEqual(opacity, [0, 0]);
		assert.deepEqual(
			[id, timing.delay],
			flights.find(([card]) => card === id),
		);
		assert.equal(timing.fill, "backwards");
		assert.equal(timing.duration, 100);
	}
});

it("resizing a paused flight and continuing releases the next move and its press gate", async (test) => {
	let paintAction = () => undefined;
	const { page, play, table, pause } = await probePauseCover(test, {
		drawReady: true,
		paint: (position, events, action) => paintAction(position, events, action),
	});

	assert.ok(play.actions().some((action) => action.type === "draw"));
	paintAction = (position, events, action) =>
		["pause", "resume"].includes(action)
			? applyPlayingPosition(position, events, action)
			: pause.applyPlayCover(position, action);
	let resize;
	bindTablePainting({
		observeViewportResize: (callback) => {
			resize = callback;
		},
		applySceneSoundCues: () => undefined,
		applyAfterPlayFocus: () => undefined,
	});
	startTablePainting();
	const question = page.createElement("dialog");
	question.hidden = true;
	table.append(question);
	bindQuestionWindowElements(question, {});
	bindTableSessionActions({ isSetupReview: () => false });
	page.defaultView = globalThis;
	const native = motionElement();
	table.animate = native.animate;
	startTableMotionState();
	startTableMotion(
		() => startTrackedMotion(table, [], { duration: 900 }).finished,
		assert.fail,
	);
	await Promise.resolve();
	await applyPlayIntent("pause");
	assert.equal(native.animations[0].playState, "paused");
	resize();
	await tableMotionDone;
	startTableMotion(
		() => startTrackedMotion(table, [], { duration: 900 }).finished,
		assert.fail,
	);
	await Promise.resolve();
	await applyPlayIntent("resume");
	assert.equal(native.animations[1].playState, "running");
	const before = play.table;
	assert.equal(applyPlayIntent("draw"), undefined);
	assert.equal(play.table, before);
	native.animations[1].finish();
	await tableMotionDone;
	await applyPlayIntent("draw");
	assert.notEqual(play.table, before);
});
it("the first hand-card press after the Collect deal lands opens its spoken question", async (test) => {
	let opening;
	const { page, play, table } = await probePauseCover(test, {
		gameId: "collect",
		way: "aloud",
		paint: (position, events, action) => {
			if (!action) {
				opening = { position, events };
				return;
			}
			return applyPlayingPosition(position, events, action);
		},
	});
	const noop = () => undefined;
	page.defaultView = globalThis;
	window.scrollTo = noop;
	test.after(() => Reflect.deleteProperty(globalThis, "CSS"));
	globalThis.CSS = { escape: String };
	globalThis.getComputedStyle = () => ({
		getPropertyValue: (token) =>
			({
				"--table-hand-width": "100px",
				"--motion-preference": "full",
				"--dur-card-move": "900ms",
				"--dur-deal": "1200ms",
				"--dur-deal-step": "100ms",
				"--lit-at": "200ms",
				"--condition-reduced-motion": "(prefers-reduced-motion: reduce)",
			})[token] ?? "100ms",
	});
	const rectangle = {
		left: 0,
		top: 0,
		right: 100,
		bottom: 140,
		width: 100,
		height: 140,
	};
	const animations = [];
	const proto = Object.getPrototypeOf(table);
	test.mock.method(proto, "getBoundingClientRect", () => rectangle);
	test.mock.method(proto, "getClientRects", () => [rectangle]);
	test.mock.method(proto, "animate", (frames, timing) => {
		const element = motionElement();
		const animation = element.animate(frames, timing);
		animations.push(animation);
		return animation;
	});
	test.mock.method(proto, "getAnimations", () => []);
	table.getBoundingClientRect = () => ({ ...rectangle, width: 0 });
	table.insertAdjacentHTML("beforeend", chunks["game-last-card"].markup);
	const question = page.getElementById("question-window");
	const panel = page.createElement("section");
	panel.className = "game-panel game-panel-collect";
	table.querySelector(".centre").append(panel);
	bindQuestionWindowElements(question, chunks["game-last-card"].pieces.timer);
	bindPauseControls(
		table.querySelector(".heap .lantern"),
		page.getElementById("pause"),
		page.getElementById("lamp"),
	);
	bindSpokenWordField(page.getElementById("say"));
	bindQuestionWindow({
		applyPlayFocus,
		applyQuietFocus,
		applyPointerPause,
		onTablePress,
		clearCardLifts: noop,
		applyPlayIntent,
		readTableScene: () => tableScene,
		readSetupAreaName: String,
	});
	startQuestionWindow();
	bindSeats({ readTableScene: () => tableScene, measureStackedHand: noop });
	bindTableSessionActions({ isSetupReview: () => false });
	startClockDisplay();
	clearPreviousView();
	bindTablePainting({
		applyTableOwl: noop,
		applyActingSeat: noop,
		applyDecks: noop,
		applyDealOwl: noop,
		applySeatLights: noop,
		onTableEvent: noop,
		applySceneSoundCues,
		applyAfterPlayFocus,
		hideSetup: noop,
		isSetupReview: () => false,
	});
	bindTableMotion({
		readReducedMotion: () => false,
		startOpeningLight: () =>
			startOpeningLight(table, startTrackedMotion, bindTableAnimation),
		applyHandArrival,
	});
	startTableMotionState();
	await applyPlayingPosition(opening.position, opening.events);
	for (let beat = 0; beat < 30; beat++) {
		await setImmediate();
		for (const animation of animations)
			if (animation.playState !== "finished") animation.finish();
	}
	await tableMotionDone;
	assert.ok(animations.some((animation) => animation.timing.duration === 900));
	const firstPress = play.actions().find((action) => action.type === "play");
	const card = table.querySelector(`[data-card="${firstPress.id}"] .pick`);
	assert.ok(card);
	assert.equal(table.hasAttribute("data-moving"), false);
	await onTablePress({
		button: 0,
		target: card,
		preventDefault: noop,
		stopImmediatePropagation: noop,
	});
	assert.equal(play.table.question?.placeId, firstPress.id);
	assert.ok(
		play.table.zones[`hand:${play.table.turnSeat}`].includes(firstPress.id),
		"the card stays in the hand while it is asked",
	);
	assert.equal(play.table.question.mode, "aloud");
	assert.equal(question.open, true);
	assert.equal(page.activeElement, page.getElementById("question-heading"));
	for (const type of ["show", "mark"]) {
		const next = play
			.actions()
			.find(
				(action) =>
					action.type === type &&
					(type === "show" || action.outcome === "right"),
			);
		const control = question
			.querySelectorAll("button")
			.find(
				(button) =>
					button.dataset.move && JSON.parse(button.dataset.move).type === type,
			);
		assert.ok(next);
		assert.ok(control);
		control.focus();
		await onTablePress({
			button: 0,
			target: control,
			preventDefault: noop,
			stopImmediatePropagation: noop,
		});
		assert.equal(page.activeElement, page.getElementById("question-heading"));
	}
});
