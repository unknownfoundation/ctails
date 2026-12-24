// Animation time is the single clock for faces, masks and sound receipts.
import {
	shuffleFallsIndex,
	SHUFFLE_LAYER_COUNT,
} from "../../../config/table-motion.mjs";
import { readBoardViews } from "../adapters/board-script.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import {
	table,
	findElement,
	SOUND_KNOCK,
	selectElements,
} from "../../../board-page.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { playing, collectServices } from "./table-opening.mjs";
import { playElement, paintPhysicalCard } from "./question-window.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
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
	paintShuffleStage,
	paintShuffleFace,
	paintDeckArrowState,
	paintDealPosition,
	paintDealWidth,
	paintPileFlight,
	paintTableMotion,
	readDeckBadge,
	paintFlightRemoval,
	paintShuffleRemoval,
	showDrawingCard,
} from "../views/card-flight.mjs";
import { startElementAnimation } from "../views/element-motion.mjs";
import { paintCardMarkup } from "../views/question-panel.mjs";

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

const SHUFFLE_FIRST_RELEASE_SHARE = 0.12;
const SHUFFLE_RELEASE_SPREAD = 0.42;
const DEAL_VISIBLE_SHARE = 0.2;
const FLIGHT_MIDPOINT = 0.5;
const PILE_LAND_SHARE = 0.85;
let tableAnimations;
export let tableMotionDone;
export let motionBusy;
let motionFrozen;
let motionSnapped;
export function startTrackedMotion(element, frames, timing) {
	return bindTableAnimation(startElementAnimation(element, frames, timing));
}
export function bindTableAnimation(animation) {
	tableAnimations.add(animation);
	if (motionSnapped) animation.finish();
	else if (motionFrozen) animation.pause();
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
	motionSnapped = motionBusy;
	for (const animation of tableAnimations) animation.finish();
}
export function startTableMotion(paint, onError, settled) {
	motionSnapped = false;
	motionBusy = true;
	paintTableMotion(table, true);
	tableMotionDone = Promise.resolve()
		.then(paint)
		.catch(onError)
		.finally(() => {
			motionBusy = false;
			motionSnapped = false;
			paintTableMotion(table, false);
			settled?.();
		});
}
export function startHandoverDelay() {
	if (!shouldSkipCardFlight())
		return startTrackedMotion(table, [], {
			duration: readMilliseconds("--d-2"),
		}).finished;
}
export function paintDeckArrow(shown) {
	paintDeckArrowState(
		table,
		findElement,
		shown,
		() => shown && !shouldSkipCardFlight(),
	);
}

export async function startPileShuffle({
	at,
	cards,
	position = playing.table,
} = {}) {
	const deck = readDeckStack(table, findElement);
	const pile = readPileStack(table, findElement);
	const stage = playElement("span", "shuffle-stage");
	paintShuffleStage(table, deck, stage);
	const reduced = shouldSkipCardFlight();
	const lengths = (
		reduced
			? ["--d-3"]
			: [
					"--d-5",
					"--d-3",
					"--d-3",
					"--d-4",
					"--d-3",
					"--d-4",
					"--d-2",
					"--d-5",
					"--d-2",
				]
	).map(readMilliseconds);
	const edges = [0];
	for (const length of lengths) edges.push(edges.at(-1) + length);
	const duration = edges.at(-1);
	const to = readFlightBounds(deck);
	const from = readFlightBounds(pile);
	const origin = from.width ? from : to;
	const x = origin.x - to.x + (origin.width - to.width) / 2,
		y = origin.y - to.y + (origin.height - to.height) / 2;
	const layers = [];
	const animations = [];
	const gathered = selectShuffleCards(
		cards ?? position.zones.deck,
		readPreviousView()?.zones.pile ?? [],
	);
	const count = gathered.length;
	for (let i = 0; i < count; i++) {
		const layer = playElement("span", "cb shuffle-card");
		const card = position.cardPlaces[gathered[i]];
		const face = paintShuffleFace(
			stage,
			layer,
			gathered[i],
			playElement,
			(face) => drawMovingFace(face, card, position),
		);
		const flipAt = reduced ? duration : edges[1] + lengths[1] / 2;
		startTrackedMotion(
			face,
			[
				{ opacity: 1 },
				{ opacity: 1, offset: flipAt / duration },
				{ opacity: 0, offset: flipAt / duration },
				{ opacity: 0 },
			],
			{ duration, fill: "forwards" },
		);
		layers.push(layer);
		const split = i % 2 ? 1 : -1;
		const formatFlightTransform = (along, spread, turn = "") =>
			"translate(" +
			(x * along + (spread * split * to.width) / 2) +
			"px," +
			y * along +
			"px) " +
			turn;

		const tilt =
			"rotate(" +
			readToken(split > 0 ? "--fan-tilt-right" : "--fan-tilt-left") +
			")";
		const path = [
			formatFlightTransform(1, 0),
			formatFlightTransform(0, 0),
			formatFlightTransform(0, 0, "rotateY(180deg)"),
			formatFlightTransform(0, 1, tilt),
			formatFlightTransform(0, 0),
			formatFlightTransform(0, 1, tilt),
			formatFlightTransform(0, 0),
			formatFlightTransform(0, 0),
			formatFlightTransform(0, 0),
			formatFlightTransform(0, 0),
		];
		const frames = reduced
			? [
					{ transform: formatFlightTransform(1, 0), opacity: 1 },
					{ transform: formatFlightTransform(1, 0), opacity: 0 },
				]
			: path.map((position, index) => ({
					transform: position,
					offset: edges[index] / duration,
					easing: index === 0 ? "linear" : readToken("--e-out"),
				}));
		if (!reduced) {
			const release =
				SHUFFLE_FIRST_RELEASE_SHARE +
				(SHUFFLE_RELEASE_SPREAD * i) / Math.max(1, count - 1);
			for (const beat of shuffleFallsIndex) {
				frames.push({
					transform: path[beat],
					offset: (edges[beat] + lengths[beat] * release) / duration,
					easing: readToken("--e-out"),
				});
			}
			frames.sort((first, second) => first.offset - second.offset);
		}
		animations.push(
			startTrackedMotion(layer, frames, { duration, fill: "both" }),
		);
	}
	const sounds = reduced
		? [null, "count"]
		: [
				null,
				"flip",
				"riffle",
				null,
				"riffle",
				null,
				SOUND_KNOCK,
				null,
				"deal",
				"count",
			];
	const cues = sounds.map(
		(cue, index) => cue && playMotionCue(stage, cue, edges[index]),
	);
	const lay = reduced ? 0 : duration - lengths.at(-1);
	const reveal = { duration: duration - lay, delay: lay, fill: "forwards" };
	startTrackedMotion(
		deck,
		[
			{ visibility: "visible", opacity: 0 },
			{ visibility: "visible", opacity: 1 },
		],
		reveal,
	);
	if (reduced) {
		const badge = readDeckBadge(deck);
		startTrackedMotion(
			badge,
			[{ visibility: "hidden" }, { visibility: "hidden" }],
			{
				duration,
			},
		);
	}
	if (at !== undefined) {
		applyTableMotionFreeze(true);
		for (const animation of tableAnimations)
			animation.currentTime = Math.min(
				Number.isFinite(at) ? Math.max(0, at) : 0,
				animation.effect.getComputedTiming().endTime,
			);
	}
	try {
		await Promise.all([
			...cues,
			...animations.map((animation) =>
				animation.finished.catch((error) => {
					if (error.name !== "AbortError") throw error;
				}),
			),
		]);
	} finally {
		paintShuffleRemoval(table, deck, layers, stage);
	}
}
export function readPileMoveOrigin(move) {
	if (!move) return null;
	const source =
		move.from === "deck"
			? readDeckStack(table, findElement)
			: readDealFaces(table, findElement, selectElements, readCardOf).get(
					move.card,
				)?.face;
	return source == null ? undefined : readFlightBounds(source);
}

export async function startPileCardFlight(tablePosition, move, origin) {
	if (!origin?.width || shouldSkipCardFlight()) return;
	let face = readPileFace(table, findElement, move.card);
	if (face && readFlightBounds(face).width) {
		paintPileFlight(face, true);
		try {
			await startCardFlight(
				face,
				buildPileFlightFrames(
					calculateFlightDisplacement(origin, readFlightBounds(face)),
				),
				move.kind,
			);
		} finally {
			paintPileFlight(face, false);
		}
		return;
	}
	// A rebuild can empty the pile before the last move into it is painted.
	const pile = readPileStack(table, findElement);
	face = playElement("span", "pile-flight");
	paintMountedPileFlight(pile, face, move.card, (face) =>
		drawMovingFace(face, tablePosition.cardPlaces[move.card], tablePosition),
	);
	try {
		await startCardFlight(
			face,
			buildPileFlightFrames(
				calculateFlightDisplacement(origin, readFlightBounds(face)),
			),
			move.kind,
		);
	} finally {
		paintFlightRemoval(face);
	}
}

function drawMovingFace(face, card, position) {
	if (position.collect)
		paintCardMarkup(
			face,
			readBoardViews().renderCollectFace(card, {
				service: collectServices.get(card.service),
				formatWord,
				formatSuitWord,
				escape: formatHtmlText,
			}),
		);
	else paintPhysicalCard(face, card, position);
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
		[...readDealFaces(table, findElement, selectElements, readCardOf)].map(
			([id, { face }]) => [id, readFlightBounds(face)],
		),
	);
}

export async function startOpeningDealMotion(moves, { started }) {
	const kind = moves[0].kind;
	if (started && kind === "deal") await startOpeningLight();
	const flight = startSlotFlights(
		moves.map((move) => move.card),
		kind,
		null,
		paintHandArrival,
	);
	paintOpeningDealStart(table);
	await flight;
	paintOpeningDealEnd(table);
	applyTableLayout();
}

// Flight lives over the table so a scrolling hand can clip cards at rest and still show the full deal.
export function startSlotFlights(ids, kind, beforeDraw, onArrival) {
	if (!ids.length || shouldSkipCardFlight()) {
		ids.forEach((id) => {
			onArrival?.(id);
		});
		return Promise.resolve();
	}
	const deck = readDeckStack(table, findElement);
	const source = readDeckLaunchBounds(deck, table, findElement);
	const board = readFlightBounds(table);
	const handWidth = readHandFlightWidth(table);
	const faces = readDealFaces(table, findElement, selectElements, readCardOf);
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
		paintDrawRoom(faces, slots, beforeDraw, {
			duration: duration + stagger * Math.max(0, cards.length - 1),
			easing,
		});
	}
	return Promise.all(
		cards.map(({ id, face, box, inSlot }, index) => {
			const flight = playElement("div", "dealing-card");
			const clone = paintDealFlight(table, flight, face, id);
			const width = inSlot ? box.width : handWidth || source.width;
			// the flying copy stands outside its hand: it carries where it lands, so a card bound for the hand in turn draws
			// a Collect icon at that hand's size from the first frame and never grows as it lands (seat.css)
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
			const landed = startCardFlight(
				flight,
				[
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
			);
			// the card in its slot stays hidden until its flying copy lands on it, so no face shows before the card arrives
			startTrackedMotion(face, [{ opacity: 0 }, { opacity: 0 }], timing);
			if (soundOn) playMotionCue(flight, "deal", delay);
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
	motionBusy = false;
	motionFrozen = false;
	motionSnapped = false;
}

function shouldSkipCardFlight() {
	return readReducedMotion();
}

function readFlightTiming(kind) {
	if (!["play", "take", "deal", "board-deal", "discard", "drop"].includes(kind))
		throw new Error("Unknown card flight " + kind);
	return {
		duration: readMilliseconds(
			kind === "board-deal" ? "--dur-board-card" : "--dur-card-move",
		),
		easing: readToken("--e-out"),
	};
}

function playMotionCue(element, cue, delay) {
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

function selectShuffleCards(recycled, prior) {
	return [
		...recycled.filter((id) => !prior.includes(id)),
		...prior.filter((id) => recycled.includes(id)),
	].slice(-SHUFFLE_LAYER_COUNT);
}

function startCardFlight(element, frames, kind, timing = {}) {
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

function paintDrawRoom(faces, slots, before, timing) {
	for (const [id, { face, slot }] of faces) {
		const was = before.get(id);
		if (!was?.width || !slots.has(slot)) continue;
		const { x, y } = calculateFlightDisplacement(was, readFlightBounds(face));
		if (!x && !y) continue;
		const held = { translate: x + "px " + y + "px" };
		startTrackedMotion(
			face,
			[held, { ...held, offset: FLIGHT_MIDPOINT }, { translate: "0px 0px" }],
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
				from.s +
				")",
		},
		{
			offset: FLIGHT_MIDPOINT,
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
			transform: "translate(0," + readToken("--lay-rise") + ")",
		},
		{ transform: "none" },
	];
}
