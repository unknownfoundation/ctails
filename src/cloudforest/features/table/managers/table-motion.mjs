// Animation time is the single clock for faces, masks and sound receipts.

import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";
import {
	findElement,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { showGameProblem } from "../../../adapters/notices.mjs";
import { isSoundOn, writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import {
	DEAL_FLIGHT_SCALE,
	DEAL_VISIBLE_SHARE,
	FLIGHT_MIDPOINT_SHARE,
	PILE_LAND_SHARE,
} from "../../../config/table-motion.mjs";
import {
	EVENT_REBUILT,
	SOUND_DEAL,
	ZONE_DECK,
} from "../../../consts/game-vocabulary.mjs";
import {
	readDealFaces,
	readDeckLaunchBounds,
	readDeckStack,
	readFlightBounds,
	readHandFlightWidth,
	readPileFace,
	readPileStack,
} from "../adapters/flight-places.mjs";
import { scrollDrawingCard } from "../adapters/focus-controls.mjs";
import { buildTableElement } from "../adapters/table-elements.mjs";
import {
	MOVE_BOARD_DEAL,
	MOVE_DEAL,
	MOVE_DISCARD,
	MOVE_DROP,
	MOVE_PLAY,
	MOVE_TAKE,
} from "../consts/table-vocabulary.mjs";
import { calculateFlightDisplacement } from "../engine/flight-geometry.mjs";
import { resolveCardFaceKind } from "../engine/table-scene.mjs";
import {
	paintDealFlight,
	paintDealPosition,
	paintDealWidth,
	paintDeckArrowState,
	paintFlightRemoval,
	paintMountedPileFlight,
	paintOpeningDealEnd,
	paintOpeningDealStart,
	paintPileFlight,
	paintTableMotion,
} from "../views/card-flight.mjs";
import { readCardOf } from "./card-names.mjs";
import { applyCardFace } from "./question-window.mjs";
import { startPileShuffleMotion } from "./start-pile-shuffle-motion.mjs";
import { playing } from "./table-opening.mjs";
import { applyTableLayout } from "./table-scenery.mjs";

let readPreviousView;

let applyStoredTableScene;

let readScene;

let applyTableOwl;

let readTableScene;

let startOpeningLight;

let applyHandArrival;

let readReducedMotion;

let tableAnimations;

export let tableMotionDone;

export let isMotionBusy;

let motionFrozen;

let motionSnapped;

const applyMovingCardFace = (face, card, position) => {
	applyCardFace({
		container: face,
		tablePosition: position,
		id: card.id,
		faceKind: resolveCardFaceKind(position),
	});
};

const shouldSkipCardFlight = () => readReducedMotion();

const readFlightTiming = (kind) => {
	if (
		![
			MOVE_PLAY,
			MOVE_TAKE,
			MOVE_DEAL,
			MOVE_BOARD_DEAL,
			MOVE_DISCARD,
			MOVE_DROP,
		].includes(kind)
	)
		throw new Error(`Unknown card flight ${kind}`);
	return {
		duration: readMilliseconds(
			kind === MOVE_BOARD_DEAL ? "--dur-board-card" : "--dur-card-move",
		),
		easing: readToken("--easing-out"),
	};
};

const measureDealFace = ({ face, slot, fallback }) => {
	const box = readFlightBounds(face);
	const bounds = readFlightBounds(slot);
	const inSlot =
		box.width && box.left >= bounds.left && box.right <= bounds.right;
	// A scrolled card lands in its hand. A folded hand receives it at the control that opens it.
	const target = bounds.width ? bounds : readFlightBounds(fallback);
	return { face, box: inSlot ? box : target, inSlot };
};

const buildPileFlightFrames = (from) => [
	{
		transform:
			"translate(" +
			from.x +
			"px," +
			from.y +
			"px) rotate(" +
			readToken("--lay-tilt") +
			") scale(" +
			from.scale +
			")",
	},
	{
		offset: FLIGHT_MIDPOINT_SHARE,
		transform:
			"translate(" +
			from.x / 2 +
			"px, calc(" +
			from.y / 2 +
			"px + " +
			readToken("--arc-lift") +
			")) rotate(" +
			readToken("--settle-tilt") +
			")",
	},
	{
		offset: PILE_LAND_SHARE,
		transform: `translate(0,${readToken("--lay-rise")})`,
	},
	{ transform: "none" },
];

export const bindTableMotion = ({
	readPreviousView: readPreviousViewInput,
	applyStoredTableScene: applyStoredTableSceneInput,
	readScene: readSceneInput,
	applyTableOwl: applyTableOwlInput,
	readTableScene: readTableSceneInput,
	startOpeningLight: startOpeningLightInput,
	applyHandArrival: applyHandArrivalInput,
	readReducedMotion: readReducedMotionInput,
}) => {
	readPreviousView = readPreviousViewInput;
	applyStoredTableScene = applyStoredTableSceneInput;
	readScene = readSceneInput;
	applyTableOwl = applyTableOwlInput;
	readTableScene = readTableSceneInput;
	startOpeningLight = startOpeningLightInput;
	applyHandArrival = applyHandArrivalInput;
	readReducedMotion = readReducedMotionInput;
};

export const bindTableAnimation = (animation) => {
	tableAnimations.add(animation);
	if (motionSnapped) animation.finish();
	else if (motionFrozen && animation.playState !== "finished")
		animation.pause();
	const clearTrackedAnimation = () => tableAnimations.delete(animation);
	animation.finished.then(clearTrackedAnimation, clearTrackedAnimation);
	return animation;
};

export const startTrackedMotion = (element, frames, timing) =>
	bindTableAnimation(startMotionAnimation({ element, frames, timing }));

const startMotionCue = (element, cue, delay) => {
	if (!isSoundOn()) return;
	if (!delay) return writeSoundCue(cue);
	const clock = startTrackedMotion(element, [], { duration: delay });
	return clock.finished.then(
		() => writeSoundCue(cue),
		(error) => {
			if (error.name !== "AbortError") showGameProblem(error);
		},
	);
};

const startCardFlight = ({ element, frames, kind, timing = {} }) => {
	return startTrackedMotion(element, frames, {
		...readFlightTiming(kind),
		...timing,
	}).finished.catch((error) => {
		if (error.name !== "AbortError") throw error;
	});
};

const startDrawRoomMotion = ({ faces, slots, before, timing }) => {
	for (const [id, { face, slot }] of faces) {
		const was = before.get(id);
		if (!(was?.width && slots.has(slot))) continue;
		const { x, y } = calculateFlightDisplacement(was, readFlightBounds(face));
		if (!(x || y)) continue;
		const held = { translate: `${x}px ${y}px` };
		startTrackedMotion(
			face,
			[
				held,
				{ ...held, offset: FLIGHT_MIDPOINT_SHARE },
				{ translate: "0px 0px" },
			],
			timing,
		);
	}
};

export const applyTableMotionFreeze = (frozen) => {
	if (motionFrozen === frozen) return;
	motionFrozen = frozen;
	for (const animation of tableAnimations) {
		if (frozen) animation.pause();
		else animation.play();
	}
};

export const stopTableMotion = () => {
	motionSnapped = isMotionBusy;
	for (const animation of tableAnimations) animation.finish();
};

export const startTableMotion = (paint, onError, settled) => {
	motionSnapped = false;
	isMotionBusy = true;
	paintTableMotion(table, true);
	tableMotionDone = Promise.resolve()
		.then(paint)
		.catch(onError)
		.finally(() => {
			isMotionBusy = false;
			motionSnapped = false;
			paintTableMotion(table, false);
			settled?.();
		});
};

export const startHandoverDelay = () => {
	if (!shouldSkipCardFlight())
		return startTrackedMotion(table, [], {
			duration: readMilliseconds("--duration-2"),
		}).finished;
};

export const applyDeckArrow = (shown) => {
	paintDeckArrowState(table, findElement, shown);
};

export const startPileShuffle = async ({
	at,
	cards,
	position = playing.table,
} = {}) => {
	return await startPileShuffleMotion(
		{ at, cards, position },
		{
			readPreviousView,
			shouldSkipCardFlight,
			startTrackedMotion,
			startMotionCue,
			applyTableMotionFreeze,
			readAnimations: () => tableAnimations,
			applyMovingCardFace,
		},
	);
};

export const readPileMoveOrigin = (move) => {
	if (!move) return null;
	const source =
		move.from === ZONE_DECK
			? readDeckStack(table, findElement)
			: readDealFaces({ table, findElement, selectElements, readCardOf }).get(
					move.card,
				)?.face;
	return source === null || source === undefined
		? undefined
		: readFlightBounds(source);
};

export const startPileCardFlight = async (tablePosition, move, origin) => {
	if (!origin?.width || shouldSkipCardFlight()) return;
	let face = readPileFace({ table, findElement, id: move.card });
	if (face && readFlightBounds(face).width) {
		paintPileFlight(face, true);
		try {
			await startCardFlight({
				element: face,
				frames: buildPileFlightFrames(
					calculateFlightDisplacement(origin, readFlightBounds(face)),
				),
				kind: move.kind,
			});
		} finally {
			paintPileFlight(face, false);
		}
		return;
	}
	// A rebuild can empty the pile before the last move into it is painted.
	const pile = readPileStack(table, findElement);
	face = buildTableElement("span", "pile-flight");
	paintMountedPileFlight({
		pile,
		face,
		id: move.card,
		drawFace: (movingFace) =>
			applyMovingCardFace(
				movingFace,
				tablePosition.cardPlaces[move.card],
				tablePosition,
			),
	});
	try {
		await startCardFlight({
			element: face,
			frames: buildPileFlightFrames(
				calculateFlightDisplacement(origin, readFlightBounds(face)),
			),
			kind: move.kind,
		});
	} finally {
		paintFlightRemoval(face);
	}
};

export const startShufflePreview = (at) => {
	const position = playing.table;
	applyStoredTableScene(
		readScene(position, [
			{ type: EVENT_REBUILT, ids: position.zones[ZONE_DECK] },
		]),
	);
	applyTableOwl(position, playing.actions(), null);
	startTableMotion(
		() => startPileShuffle({ at }),
		showGameProblem,
		() => {
			applyStoredTableScene(readScene(playing.table, []));
			applyTableOwl(playing.table, playing.actions(), null);
			applyDeckArrow(readTableScene().deckArrow);
		},
	);
};

export const measureHandsBeforeDraw = () => {
	return new Map(
		[...readDealFaces({ table, findElement, selectElements, readCardOf })].map(
			([id, { face }]) => [id, readFlightBounds(face)],
		),
	);
};

// Flight lives over the table so a scrolling hand can clip cards at rest and still show the full deal.
export const startSlotFlights = ({ ids, kind, beforeDraw, onArrival }) => {
	if (!ids.length || shouldSkipCardFlight()) {
		const arrivalCount = ids.length;
		for (let index = 0; index < arrivalCount; index++) {
			if (index in ids) onArrival?.(ids[index]);
		}
		return Promise.resolve();
	}
	const deck = readDeckStack(table, findElement);
	const source = readDeckLaunchBounds(deck, table, findElement);
	const board = readFlightBounds(table);
	const handWidth = readHandFlightWidth(table);
	const faces = readDealFaces({
		table,
		findElement,
		selectElements,
		readCardOf,
	});
	const cards = ids.flatMap((id) => {
		const destination = faces.get(id);
		if (!destination) return [];
		if (beforeDraw) scrollDrawingCard(destination);
		return [{ id, ...measureDealFace(destination) }];
	});
	const { duration, easing } = readFlightTiming(kind);
	const stagger = Math.min(
		Math.max(0, readMilliseconds("--dur-deal") - duration) /
			Math.max(cards.length - 1, 1),
		readMilliseconds("--dur-deal-step"),
	);
	if (beforeDraw) {
		const slots = new Set(
			ids.flatMap((id) => (faces.has(id) ? [faces.get(id).slot] : [])),
		);
		startDrawRoomMotion({
			faces,
			slots,
			before: beforeDraw,
			timing: {
				duration: duration + stagger * Math.max(0, cards.length - 1),
				easing,
			},
		});
	}
	return Promise.all(
		cards.map(({ id, face, box, inSlot }, index) => {
			const flight = buildTableElement("div", "dealing-card");
			const clone = paintDealFlight({ table, flight, face, id });
			const width = inSlot ? box.width : handWidth || source.width;
			// the flying copy stands outside its hand: it carries where it lands, so a card bound for the hand in turn draws
			// a Collect icon at that hand's size from the first frame and never grows as it lands (seat-arrangement.css)
			paintDealWidth(flight, width, face);
			const height = inSlot ? box.height : readFlightBounds(clone).height;
			paintDealPosition(flight, {
				height,
				left: box.left + (box.width - width) / 2 - board.left,
				top: box.top + (box.height - height) / 2 - board.top,
			});
			const offset = calculateFlightDisplacement(
				beforeDraw?.get(id) ?? source,
				readFlightBounds(flight),
			);
			const delay = index * stagger;
			const timing = { duration, delay, easing, fill: "backwards" };
			const landed = startCardFlight({
				element: flight,
				frames: [
					{
						transform:
							"translate(" +
							offset.x +
							"px," +
							offset.y +
							"px) rotate(" +
							readToken("--deal-tilt") +
							") " +
							DEAL_FLIGHT_SCALE,
						opacity: 0,
					},
					{ offset: DEAL_VISIBLE_SHARE, opacity: 1 },
					{
						transform: inSlot ? "none" : DEAL_FLIGHT_SCALE,
						opacity: inSlot ? 1 : 0,
					},
				],
				kind,
				timing,
			});
			// the card in its slot stays hidden until its flying copy lands on it, so no face shows before the card arrives
			startTrackedMotion(face, [{ opacity: 0 }, { opacity: 0 }], timing);
			startMotionCue(flight, SOUND_DEAL, delay);
			return landed.finally(() => {
				paintFlightRemoval(flight);
				onArrival?.(id);
			});
		}),
	);
};

export const startOpeningDealMotion = async (moves, { started }) => {
	const kind = moves[0].kind;
	if (started && kind === MOVE_DEAL) await startOpeningLight();
	const flight = startSlotFlights({
		ids: moves.map((move) => move.card),
		kind,
		beforeDraw: null,
		onArrival: applyHandArrival,
	});
	paintOpeningDealStart(table);
	await flight;
	paintOpeningDealEnd(table);
	applyTableLayout(playing?.table);
};

export const startTableMotionState = () => {
	tableAnimations = new Set();
	tableMotionDone = Promise.resolve();
	isMotionBusy = false;
	motionFrozen = false;
	motionSnapped = false;
};
