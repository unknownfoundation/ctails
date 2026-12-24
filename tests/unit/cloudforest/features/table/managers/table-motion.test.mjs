// The browser owns animation time. These controls supply finish, pause and play receipts.
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";
import { dealFlights } from "../../../../../fixtures/cloudforest/deal-flights.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/setup/managers/entrance.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../../../src/cloudforest/features/table/managers/opening-light.mjs";
import "../../../../../../src/cloudforest/features/table/views/opening-light.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";

import { startCollect } from "../../../../../fixtures/cloudforest/collect-table-fixture.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";

const buildOpeningMotionProbe = ({
	window,
	pageDocument,
	table,
	face,
	sheet,
	session,
	noop,
	dark,
	stepState,
}) => ({
	source: `
      playing=session;
      questionWindow=sheet;
      readScene=(t,events)=>tableSceneFor(t,playing.actions(),events);
      startSlotFlights=()=>startTrackedMotion(face,[],{duration:900}).finished;
      findPlaySeat=noop;
      paintPlaySeats=noop;
      paintPile=noop;
      paintDeckArrow=noop;
      paintBoardPanel=t=>t.question && {phase:t.phase};
      paintQuestionContents=noop;
      paintQuestionAttribution=noop;
      onTableEvent=noop;
      ({paint:applyPlayingPosition,press:onBoardControlPress})`,
	sandbox: {
		tableSceneFor,
		window,
		pageDocument,
		stackedArrangement: new EventTarget(),
		table,
		face,
		sheet,
		session,
		noop,
		setup: null,
		main: { dataset: {} },
		end: null,
		gameData: { offers: { collect: { defaultListEntries: 4 } } },
		GAME: { collect: "collect", flash: "flash" },
		GAME_LAST_CARD: "last-card",
		ANSWERS_ALOUD: "aloud",
		CARD_FIGURE: ".card-figure",
		PAGE_HEADING: "h1",
		DRAW_CARD: "draw-card",
		PICK: ".pick",
		SUITS_BUTTON: ".suits button",
		QUESTION_HEADING: "question-heading",
		QUESTION_BODY: ".question-body",
		coverActions: [],
		answerPresses: new Set(),
		ABANDON: "abandon",
		RESUMED: "resumed",
		soundOn: false,
		isSetupReviewActive: false,
		selectElements: () => [dark],
		findElement: () => ({ dataset: {} }),
		readTableTurnSeat: () => ({
			dataset: { seat: stepState.position.turnSeat },
		}),
		formatGameName: (id) => id,
		readMilliseconds: () => 200,
		focusQuiet: (element) => {
			pageDocument.activeElement = element;
		},
		isVisiblePlayTarget: () => true,
		focusPlay: noop,
		hideSetup: noop,
		showTableCentre: noop,
		paintPlayCover: noop,
		paintTableOwl: noop,
		paintActingSeat: noop,
		applyTableLayout: noop,
		paintTableClock: noop,
		paintDecks: noop,
		paintQuestionClock: noop,
		paintDealOwl: noop,
		applySeatLights: noop,
		showGameProblem: assert.fail,
		OPENING_DEAL: "data-opening-deal",
	},
});

it("resizing a paused flight and continuing releases the next move and its press gate", async () => {
	const table = motionElement(),
		window = new EventTarget();
	const accepted = [];
	const manager = runForestModules({
		paths: [
			"features/table/managers/table-motion.mjs",
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
		],
		source: `
      readScene=()=>({moves:[],cues:[]});
      paintPosition=()=>{};
      playing={table:{},actions:()=>[{type:'draw'}],applyPlayAction:async action=>accepted.push(action.type)};
      ({move(){startTableMotion(()=>startTrackedMotion(table,[],{}).finished);return tableMotionDone;},
        cover(reason){return applyPlayingPosition({covers:reason?['pause']:[]},[],reason?'pause':'resume');},applyPlayIntent})`,
		sandbox: {
			table,
			window,
			pageDocument: new EventTarget(),
			stackedArrangement: new EventTarget(),
			accepted,
			applyTableLayout: () => undefined,
			soundOn: false,
			paintPlayCover: () => undefined,
			coverActions: ["pause", "resume"],
			answerPresses: new Set(),
			ABANDON: "abandon",
			questionWindow: { hidden: true },
			showGameProblem: assert.fail,
		},
	});
	const first = manager.move();
	await Promise.resolve();
	await manager.cover(true);
	assert.equal(table.animations[0].playState, "paused");
	window.dispatchEvent(new Event("resize"));
	await first;
	await manager.cover(false);
	const second = manager.move();
	await Promise.resolve();
	assert.equal(table.animations[1].playState, "running");
	await manager.applyPlayIntent("draw");
	assert.deepEqual(accepted, []);
	table.animations[1].finish();
	await second;
	await manager.applyPlayIntent("draw");
	assert.deepEqual(accepted, ["draw"]);
});
it("only a starting hand waits for the lantern before its dealt cards fly", async () => {
	for (const [kind, started, lights] of [
		["deal", true, true],
		["board-deal", true, false],
		["deal", false, false],
	]) {
		const lantern = Promise.withResolvers(),
			flights = [];
		let lighting = false;
		const move = runForestModules({
			paths: ["features/table/managers/table-motion.mjs"],
			source: `
        startSlotFlights=({ids,kind})=>flights.push([Array.from(ids),kind]);
        startOpeningDealMotion`,
			sandbox: {
				flights,
				Array,
				table: motionElement(),
				paintHandArrival: () => undefined,
				OPENING_DEAL: "data-opening-deal",
				applyTableLayout: () => undefined,
				startOpeningLight: () => {
					lighting = true;
					return lantern.promise;
				},
			},
		});
		const done = move(
			[
				{ kind, card: "first" },
				{ kind, card: "second" },
			],
			{ started },
		);
		assert.equal(lighting, lights);
		if (lights) {
			assert.deepEqual(flights, []);
			lantern.resolve();
		}
		await done;
		assert.deepEqual(Array.from(flights[0]), [["first", "second"], kind]);
	}
});
it("the first hand-card press after the Collect deal lands opens its spoken question", async () => {
	const opening = startCollect({ way: "aloud" });
	let position = opening.table;
	const actions = () => opening.engine.listLegalActions(position);
	const table = motionElement(),
		dark = motionElement(),
		face = motionElement();
	const attributes = new Set(),
		window = new EventTarget(),
		pageDocument = new EventTarget();
	const heading = {},
		draw = {},
		questionHeading = {},
		rulesLink = {};
	pageDocument.querySelectorAll = () => [rulesLink];
	const sheet = {
		dataset: {},
		hidden: true,
		show() {
			this.open = true;
		},
	};
	table.setAttribute = (name) => attributes.add(name);
	table.removeAttribute = (name) => attributes.delete(name);
	table.hasAttribute = (name) => attributes.has(name);
	table.dataset = {};
	table.children = [];
	table.querySelectorAll = () => [dark];
	table.toggleAttribute = () => undefined;
	table.classList = {
		remove: () => undefined,
		add(name) {
			if (name === "motion-lit") dark.animate([], {});
		},
	};
	pageDocument.getElementById = (id) =>
		({ "draw-card": draw, h1: heading, "question-heading": questionHeading })[
			id
		];
	const session = {
		get table() {
			return position;
		},
		actions,
		applyQuestionShown: () => undefined,
		async applyPlayAction(action) {
			const step = opening.engine.applyTableAction(position, {
				...action,
				tableId: position.tableId,
				revision: position.revision,
				now: 0,
			});
			position = step.table;
			await view.paint(position, step.events, action.type);
		},
	};
	const noop = () => undefined;
	window.scrollTo = noop;
	window.CTales ??= {};
	window.CTales.forestBoards = { focusAfterTableAction: noop };
	// The browser settles each finite animation. Wall-clock timers do not receive that finish.
	window.setTimeout = noop;
	const view = runForestModules({
		paths: [
			"features/setup/managers/entrance.mjs",
			"features/table/managers/opening-light.mjs",
			"features/table/views/opening-light.mjs",
			"features/table/managers/table-motion.mjs",
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
			"features/table/managers/deferred-board-views.mjs",
		],
		...buildOpeningMotionProbe({
			window,
			pageDocument,
			table,
			face,
			sheet,
			session,
			noop,
			dark,
			stepState: {
				get position() {
					return position;
				},
			},
		}),
	});
	const beat = () => new Promise((resolve) => setImmediate(resolve));
	await view.paint(position, opening.events);
	await beat();
	for (const element of [table, dark, face]) {
		for (const animation of element.animations) animation.finish();
		await beat();
	}
	const play = actions().find((action) => action.type === "play");
	await view.press({ dataset: { move: JSON.stringify(play) } });
	assert.equal(position.question?.placeId, play.id);
	assert.ok(
		position.zones[`hand:${position.turnSeat}`].includes(play.id),
		"the card stays in the hand while it is asked",
	);
	assert.equal(position.question.mode, "aloud");
	assert.equal(sheet.open, true);
	assert.equal(pageDocument.activeElement, questionHeading);
	for (const type of ["show", "mark"]) {
		const action = actions().find(
			(requestedAction) =>
				requestedAction.type === type &&
				(type === "show" || requestedAction.outcome === "right"),
		);
		const control = { dataset: { move: JSON.stringify(action) } };
		pageDocument.activeElement = control;
		await view.press(control);
		assert.equal(pageDocument.activeElement, questionHeading);
	}
});
it("Flash board flights reach the face at 600 ms and hand deals at 900 ms", async () => {
	const flight = runForestModules({
		paths: ["features/table/managers/table-motion.mjs"],
		source: "\nstartCardFlight",
		sandbox: {
			readMilliseconds: (key) =>
				({ "--dur-board-card": 600, "--dur-card-move": 900 })[key],
			readToken: () => "ease-out",
		},
	});
	for (const [kind, duration] of [
		["board-deal", 600],
		["deal", 900],
	]) {
		const face = motionElement();
		const landing = flight({ element: face, frames: [], kind });
		assert.equal(face.animations[0].timing.duration, duration);
		face.animations[0].finish();
		await landing;
	}
});

it("every landing face stays transparent through its own delay and flight, including a clipped face", async () => {
	const masks = [],
		flights = [];
	const hands = [
		{ id: "whole" },
		{ id: "clipped", box: { left: -10, right: 90 } },
	];
	const seam = dealFlights({
		hands,
		onFlight: (record, delay) => flights.push([record.id, delay]),
		onFace: (record, frames, timing) =>
			masks.push([
				record.id,
				Array.from(frames, (frame) => frame.opacity),
				timing,
			]),
	});
	const deal = runForestModules({
		paths: ["features/table/managers/table-motion.mjs"],
		source: "\nstartSlotFlights",
		sandbox: {
			...seam,
			window: { matchMedia: () => ({ matches: false }) },
			getComputedStyle: () => ({ getPropertyValue: () => 100 }),
			soundOn: false,
			readMilliseconds: (token) => (token === "--dur-deal" ? 200 : 100),
		},
	});
	await deal({ ids: hands.map((card) => card.id), kind: "deal" });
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
