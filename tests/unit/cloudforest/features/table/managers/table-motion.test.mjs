// The browser owns animation time. These controls supply finish, pause and play receipts.
import { dealFlights } from "../../../../../support/cloudforest/deal-flights.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import {
	FRONT_STACK,
	PILE_STACK,
} from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";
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
import { describe, it } from "node:test";

import { startCollect } from "../../../../../support/cloudforest/collect-table-fixture.mjs";
import { tableSceneFor } from "../../../../../support/cloudforest/scene-fixture.mjs";

function motionElement() {
	const animations = [];
	return {
		animations,
		setAttribute() {},
		removeAttribute() {},
		getAnimations: () => animations,
		getBoundingClientRect: () => ({ x: 0, y: 0, width: 80, height: 112 }),
		animate(frames, timing) {
			const { promise, resolve } = Promise.withResolvers();
			const animation = {
				playState: "running",
				finished: promise,
				frames,
				timing,
				effect: { getKeyframes: () => frames },
				cancel() {},
				pause() {
					this.playState = "paused";
				},
				play() {
					this.playState = "running";
				},
				finish() {
					this.playState = "finished";
					resolve();
				},
			};
			animations.push(animation);
			return animation;
		},
	};
}

describe("Table motion", () => {
	it("resizing a paused flight and continuing releases the next move and its press gate", async () => {
		const table = motionElement(),
			window = new EventTarget();
		const accepted = [];
		const manager = runForestModules(
			[
				"features/table/managers/table-motion.mjs",
				"features/table/managers/table-opening.mjs",
				"features/table/managers/table-session-actions.mjs",
				"features/table/managers/table-painting.mjs",
				"features/table/managers/table-leaving.mjs",
			],
			`
      readScene=()=>({moves:[],cues:[]});
      paintPosition=()=>{};
      playing={table:{},actions:()=>[{type:'draw'}],applyPlayAction:async action=>accepted.push(action.type)};
      ({move(){startTableMotion(()=>startTrackedMotion(table,[],{}).finished);return tableMotionDone;},
        cover(reason){return paintPlaying({covers:reason?['pause']:[]},[],reason?'pause':'resume');},applyPlayIntent})`,
			{
				table,
				window,
				pageDocument: new EventTarget(),
				narrow: new EventTarget(),
				accepted,
				applyTableLayout() {},
				soundOn: false,
				paintPlayCover() {},
				coverActions: ["pause", "resume"],
				answerPresses: new Set(),
				ABANDON: "abandon",
				questionWindow: { hidden: true },
				showGameProblem: assert.fail,
			},
		);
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
			const move = runForestModules(
				["features/table/managers/table-motion.mjs"],
				`
        startSlotFlights=(cards,kind)=>flights.push([Array.from(cards),kind]);
        startOpeningDealMotion`,
				{
					flights,
					Array,
					table: motionElement(),
					paintHandArrival() {},
					OPENING_DEAL: "data-opening-deal",
					applyTableLayout() {},
					startOpeningLight: () => {
						lighting = true;
						return lantern.promise;
					},
				},
			);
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
		table.toggleAttribute = () => {};
		table.classList = {
			remove() {},
			add(name) {
				if (name === "m-lit") dark.animate([], {});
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
			applyQuestionShown() {},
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
		const noop = () => {};
		window.scrollTo = noop;
		window.CTales ??= {};
		window.CTales.forestBoards = { focusAfterTableAction: noop };
		// The browser settles each finite animation. Wall-clock timers do not receive that finish.
		window.setTimeout = noop;
		const view = runForestModules(
			[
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
			`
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
      ({paint:paintPlaying,press:onBoardControlPress})`,
			{
				tableSceneFor,
				window,
				pageDocument,
				narrow: new EventTarget(),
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
				CARD_FIGURE: ".c-fig",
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
				reviewSetup: false,
				selectElements: () => [dark],
				findElement: () => ({ dataset: {} }),
				readMovingSeat: () => ({ dataset: { p: position.turnSeat } }),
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
				paintSeatLights: noop,
				showGameProblem: assert.fail,
				OPENING_DEAL: "data-opening-deal",
			},
		);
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
			position.zones["hand:" + position.turnSeat].includes(play.id),
			"the card stays in the hand while it is asked",
		);
		assert.equal(position.question.mode, "aloud");
		assert.equal(sheet.open, true);
		assert.equal(pageDocument.activeElement, questionHeading);
		for (const type of ["show", "mark"]) {
			const action = actions().find(
				(action) =>
					action.type === type &&
					(type === "show" || action.outcome === "right"),
			);
			const control = { dataset: { move: JSON.stringify(action) } };
			pageDocument.activeElement = control;
			await view.press(control);
			assert.equal(pageDocument.activeElement, questionHeading);
		}
	});
	it("Flash board flights reach the face at 600 ms and hand deals at 900 ms", async () => {
		const flight = runForestModules(
			["features/table/managers/table-motion.mjs"],
			"\nstartCardFlight",
			{
				readMilliseconds: (key) =>
					({ "--dur-board-card": 600, "--dur-card-move": 900 })[key],
				readToken: () => "ease-out",
			},
		);
		for (const [kind, duration] of [
			["board-deal", 600],
			["deal", 900],
		]) {
			const face = motionElement();
			const landing = flight(face, [], kind);
			assert.equal(face.animations[0].timing.duration, duration);
			face.animations[0].finish();
			await landing;
		}
	});
	it("the shuffle sounds both riffles and reveals the deck and count on the lay", async () => {
		const deck = motionElement(),
			count = motionElement(),
			pile = motionElement(),
			sounds = [];
		const shuffle = runForestModules(
			["features/table/managers/table-motion.mjs"],
			"\nstartPileShuffle",
			{
				table: motionElement(),
				previousView: null,
				window: { matchMedia: () => ({ matches: false }) },
				DECKS_LEFT: ".count",
				soundOn: true,
				SOUND_KNOCK: "knock",
				play: (name) => sounds.push(name),
				findElement: (selector) =>
					({ [FRONT_STACK]: deck, ".count": count, [PILE_STACK]: pile })[
						selector
					],
				readMilliseconds: (key) =>
					({ "--d-2": 200, "--d-3": 320, "--d-4": 600, "--d-5": 900 })[key],
				playElement: () =>
					Object.assign(motionElement(), {
						dataset: {},
						append() {},
						remove() {},
					}),
				paintPhysicalCard() {},
				readToken: () => "0deg",
			},
		);
		const layers = [];
		let stage;
		deck.after = (element) => {
			stage = element;
			stage.prepend = (layer) => layers.push(layer);
		};
		const done = shuffle({
			position: { zones: { deck: ["card"] }, cardPlaces: { card: {} } },
		});
		assert.deepEqual(
			layers.map((layer) => layer.dataset.card),
			["card"],
		);
		assert.equal(count.animations.length, 0);
		{
			const reveal = deck.animations.find((a) =>
				a.frames.some((frame) => frame.visibility === "visible"),
			);
			assert.equal(reveal.timing.delay, 4160);
			assert.equal(reveal.timing.duration, 200);
		}
		const beats = [];
		for (const cue of stage.animations) {
			cue.finish();
			await Promise.resolve();
			beats.push([cue.timing.duration, sounds.at(-1)]);
		}
		assert.deepEqual(beats, [
			[900, "flip"],
			[1220, "riffle"],
			[2140, "riffle"],
			[3060, "knock"],
			[4160, "deal"],
			[4360, "count"],
		]);
		// The card's own landing completes the shuffle after the timed cues.
		for (const el of layers)
			for (const animation of el.animations) animation.finish();
		await done;
	});
});

it("S1.09 every landing face stays transparent through its own delay and flight, including a clipped face", async () => {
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
	const deal = runForestModules(
		["features/table/managers/table-motion.mjs"],
		"\nstartSlotFlights",
		{
			...seam,
			window: { matchMedia: () => ({ matches: false }) },
			getComputedStyle: () => ({ getPropertyValue: () => 100 }),
			soundOn: false,
			readMilliseconds: (token) => (token === "--dur-deal" ? 200 : 100),
		},
	);
	await deal(
		hands.map((card) => card.id),
		"deal",
	);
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
