// Animation time is the single clock for faces, masks and sound receipts.
import {
	FLIGHT_MIDPOINT_SHARE,
	PILE_LAND_SHARE,
	DEAL_VISIBLE_SHARE,
} from "../../../config/table-motion.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { table, findElement, selectElements } from "../../../board-page.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { playing } from "./table-opening.mjs";
import { buildTableElement, paintPhysicalCard } from "./question-window.mjs";
import { calculateFlightDisplacement } from "./flight-geometry.mjs";
import {
	readDealFaces,
	readDeckLaunchBounds,
	readDeckStack,
	readFlightBounds,
	readHandFlightWidth,
	readPileFace,
	readPileStack,
} from "../adapters/flight-places.mjs";
import { readCardOf } from "./card-names.mjs";
import { applyTableLayout } from "./table-scenery.mjs";
import {
	paintDealFlight,
	paintOpeningDealStart,
	paintOpeningDealEnd,
	paintMountedPileFlight,
	paintDeckArrowState,
	paintDealPosition,
	paintDealWidth,
	paintPileFlight,
	paintTableMotion,
	paintFlightRemoval,
	showDrawingCard,
} from "../views/card-flight.mjs";
import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";
import { paintCardMarkup } from "../views/question-panel.mjs";
import { buildCollectFaceMarkup } from "./collect-face-markup.mjs";

import { startPileShuffleMotion } from "./start-pile-shuffle-motion.mjs";

let readPreviousView;
let applyStoredTableScene;
let readScene;
let paintTableOwl;
let readTableScene;
let startOpeningLight;
let paintHandArrival;
let readReducedMotion;

export function bindTableMotion({
	readPreviousView: readPreviousViewInput,
	applyStoredTableScene: rememberTableSceneInput,
	readScene: readSceneInput,
	paintTableOwl: paintTableOwlInput,
	readTableScene: readTableSceneInput,
	startOpeningLight: lightUpInput,
	paintHandArrival: receiveHandCardInput,
	readReducedMotion: readReducedMotionInput,
}) {
	readPreviousView = readPreviousViewInput;
	applyStoredTableScene = rememberTableSceneInput;
	readScene = readSceneInput;
	paintTableOwl = paintTableOwlInput;
	readTableScene = readTableSceneInput;
	startOpeningLight = lightUpInput;
	paintHandArrival = receiveHandCardInput;
	readReducedMotion = readReducedMotionInput;
}

let tableAnimations;
export let tableMotionDone;
export let isMotionBusy;
let motionFrozen;
let motionSnapped;
export function startTrackedMotion(element, frames, timing) {
	return bindTableAnimation(startMotionAnimation({ element, frames, timing }));
}
export function bindTableAnimation(animation) {
	tableAnimations.add(animation);
	if (motionSnapped) animation.finish();
	else if (motionFrozen && animation.playState !== "finished")
		animation.pause();
	const clearTrackedAnimation = () => tableAnimations.delete(animation);
	animation.finished.then(clearTrackedAnimation, clearTrackedAnimation);
	return animation;
}
export function applyTableMotionFreeze(frozen) {
	if (motionFrozen === frozen) return;
	motionFrozen = frozen;
	for (const animation of tableAnimations) {
		if (frozen) animation.pause();
		else animation.play();
	}
}
export function stopTableMotion() {
	motionSnapped = isMotionBusy;
	for (const animation of tableAnimations) animation.finish();
}
export function startTableMotion(paint, onError, settled) {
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
}
export function startHandoverDelay() {
	if (!shouldSkipCardFlight())
		return startTrackedMotion(table, [], {
			duration: readMilliseconds("--duration-2"),
		}).finished;
}
export function paintDeckArrow(shown) {
	paintDeckArrowState(table, findElement, shown);
}

export async function startPileShuffle({
	at,
	cards,
	position = playing.table,
} = {}) {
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
}
export function readPileMoveOrigin(move) {
	if (!move) return null;
	const source =
		move.from === "deck"
			? readDeckStack(table, findElement)
			: readDealFaces({ table, findElement, selectElements, readCardOf }).get(
					move.card,
				)?.face;
	return source === null || source === undefined
		? undefined
		: readFlightBounds(source);
}

export async function startPileCardFlight(tablePosition, move, origin) {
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
}

function applyMovingCardFace(face, card, position) {
	if (position.collect) paintCardMarkup(face, buildCollectFaceMarkup(card));
	else
		paintPhysicalCard({
			container: face,
			place: card,
			tablePosition: position,
		});
}

export function paintShufflePreview(at) {
	const position = playing.table;
	applyStoredTableScene(
		readScene(position, [{ type: "rebuilt", ids: position.zones.deck }]),
	);
	paintTableOwl(position, playing.actions(), null);
	startTableMotion(
		() => startPileShuffle({ at }),
		showGameProblem,
		() => {
			applyStoredTableScene(readScene(playing.table, []));
			paintTableOwl(playing.table, playing.actions(), null);
			paintDeckArrow(readTableScene().deckArrow);
		},
	);
}
export function measureHandsBeforeDraw() {
	return new Map(
		[...readDealFaces({ table, findElement, selectElements, readCardOf })].map(
			([id, { face }]) => [id, readFlightBounds(face)],
		),
	);
}

export async function startOpeningDealMotion(moves, { started }) {
	const kind = moves[0].kind;
	if (started && kind === "deal") await startOpeningLight();
	const flight = startSlotFlights({
		ids: moves.map((move) => move.card),
		kind,
		beforeDraw: null,
		onArrival: paintHandArrival,
	});
	paintOpeningDealStart(table);
	await flight;
	paintOpeningDealEnd(table);
	applyTableLayout();
}

// Flight lives over the table so a scrolling hand can clip cards at rest and still show the full deal.
export function startSlotFlights({ ids, kind, beforeDraw, onArrival }) {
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
		if (beforeDraw) showDrawingCard(destination);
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
		paintDrawRoom({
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
							") scale(.6)",
						opacity: 0,
					},
					{ offset: DEAL_VISIBLE_SHARE, opacity: 1 },
					{ transform: inSlot ? "none" : "scale(.6)", opacity: inSlot ? 1 : 0 },
				],
				kind,
				timing,
			});
			// the card in its slot stays hidden until its flying copy lands on it, so no face shows before the card arrives
			startTrackedMotion(face, [{ opacity: 0 }, { opacity: 0 }], timing);
			if (soundOn) startMotionCue(flight, "deal", delay);
			return landed.finally(() => {
				paintFlightRemoval(flight);
				onArrival?.(id);
			});
		}),
	);
}
export function startTableMotionState() {
	tableAnimations = new Set();
	tableMotionDone = Promise.resolve();
	isMotionBusy = false;
	motionFrozen = false;
	motionSnapped = false;
}

function shouldSkipCardFlight() {
	return readReducedMotion();
}

function readFlightTiming(kind) {
	if (!["play", "take", "deal", "board-deal", "discard", "drop"].includes(kind))
		throw new Error(`Unknown card flight ${kind}`);
	return {
		duration: readMilliseconds(
			kind === "board-deal" ? "--dur-board-card" : "--dur-card-move",
		),
		easing: readToken("--easing-out"),
	};
}

function startMotionCue(element, cue, delay) {
	if (!soundOn) return;
	if (!delay) return play(cue);
	const clock = startTrackedMotion(element, [], { duration: delay });
	return clock.finished.then(
		() => play(cue),
		(error) => {
			if (error.name !== "AbortError") showGameProblem(error);
		},
	);
}

function startCardFlight({ element, frames, kind, timing = {} }) {
	return startTrackedMotion(element, frames, {
		...readFlightTiming(kind),
		...timing,
	}).finished.catch((error) => {
		if (error.name !== "AbortError") throw error;
	});
}

function measureDealFace({ face, slot, fallback }) {
	const box = readFlightBounds(face);
	const bounds = readFlightBounds(slot);
	const inSlot =
		box.width && box.left >= bounds.left && box.right <= bounds.right;
	// A scrolled card lands in its hand. A folded hand receives it at the control that opens it.
	const target = bounds.width ? bounds : readFlightBounds(fallback);
	return { face, box: inSlot ? box : target, inSlot };
}

function paintDrawRoom({ faces, slots, before, timing }) {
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
}

function buildPileFlightFrames(from) {
	return [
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
}
