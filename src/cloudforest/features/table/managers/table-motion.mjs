// Animation time is the single clock for faces, masks and sound receipts.
import {
	SHUFFLE_FALLS,
	SHUFFLE_LAYERS,
} from "../../../config/table-motion.mjs";
import { readBoardViews } from "../adapters/board-script.mjs";
import { suitWord } from "../../../shared/suit-words.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { table, $, SOUND_KNOCK, $$ } from "../../../board-page.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { playing, collectServices } from "./table-opening.mjs";
import { playElement, paintPhysicalCard } from "./question-window.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { delta } from "./flight-geometry.mjs";
import {
	readDealFaces,
	readDeckLaunchBounds,
	readDeckStack,
	readFlightBounds,
	readHandFlightWidth,
	readPileFace,
	readPileStack,
} from "../adapters/flight-places.mjs";
import { cardOf } from "./card-names.mjs";
import { layOutTable } from "./table-scenery.mjs";
import {
	attachDealFlight,
	beginOpeningDeal,
	finishOpeningDeal,
	mountPileFlight,
	mountShuffle,
	mountShuffleFace,
	paintDeckArrowState,
	paintDealPosition,
	paintDealWidth,
	paintPileFlight,
	paintTableMotion,
	readDeckBadge,
	removeFlight,
	removeShuffle,
	showDrawingCard,
} from "../views/card-flight.mjs";
import { animateElement } from "../views/element-motion.mjs";
import { paintCardMarkup } from "../views/question-panel.mjs";

let readPreviousView;
let rememberTableScene;
let readScene;
let paintTableOwl;
let readTableScene;
let lightUp;
let receiveHandCard;
let readReducedMotion;

export function connectTableMotion({
	readPreviousView: readPreviousViewInput,
	rememberTableScene: rememberTableSceneInput,
	readScene: readSceneInput,
	paintTableOwl: paintTableOwlInput,
	readTableScene: readTableSceneInput,
	lightUp: lightUpInput,
	receiveHandCard: receiveHandCardInput,
	readReducedMotion: readReducedMotionInput,
}) {
	readPreviousView = readPreviousViewInput;
	rememberTableScene = rememberTableSceneInput;
	readScene = readSceneInput;
	paintTableOwl = paintTableOwlInput;
	readTableScene = readTableSceneInput;
	lightUp = lightUpInput;
	receiveHandCard = receiveHandCardInput;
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
export function trackMotion(element, frames, timing) {
	return trackTableAnimation(animateElement(element, frames, timing));
}
export function trackTableAnimation(animation) {
	tableAnimations.add(animation);
	if (motionSnapped) animation.finish();
	else if (motionFrozen) animation.pause();
	const remove = () => tableAnimations.delete(animation);
	animation.finished.then(remove, remove);
	return animation;
}
export function freezeTableMotion(frozen) {
	if (motionFrozen === frozen) return;
	motionFrozen = frozen;
	for (const animation of tableAnimations) {
		if (frozen) animation.pause();
		else animation.play();
	}
}
export function finishTableMotion() {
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
export function settleHandover() {
	if (!skipCardFlight())
		return trackMotion(table, [], { duration: readMilliseconds("--d-2") })
			.finished;
}
export function paintDeckArrow(shown) {
	paintDeckArrowState(table, $, shown, () => shown && !skipCardFlight());
}

export async function shufflePile({
	at,
	cards,
	position = playing.table,
} = {}) {
	const deck = readDeckStack(table, $);
	const pile = readPileStack(table, $);
	const stage = playElement("span", "shuffle-stage");
	mountShuffle(table, deck, stage);
	const reduced = skipCardFlight();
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
		const face = mountShuffleFace(
			stage,
			layer,
			gathered[i],
			playElement,
			(face) => drawMovingFace(face, card, position),
		);
		const flipAt = reduced ? duration : edges[1] + lengths[1] / 2;
		trackMotion(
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
		const transform = (along, spread, turn = "") =>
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
			transform(1, 0),
			transform(0, 0),
			transform(0, 0, "rotateY(180deg)"),
			transform(0, 1, tilt),
			transform(0, 0),
			transform(0, 1, tilt),
			transform(0, 0),
			transform(0, 0),
			transform(0, 0),
			transform(0, 0),
		];
		const frames = reduced
			? [
					{ transform: transform(1, 0), opacity: 1 },
					{ transform: transform(1, 0), opacity: 0 },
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
			for (const beat of SHUFFLE_FALLS) {
				frames.push({
					transform: path[beat],
					offset: (edges[beat] + lengths[beat] * release) / duration,
					easing: readToken("--e-out"),
				});
			}
			frames.sort((a, b) => a.offset - b.offset);
		}
		animations.push(trackMotion(layer, frames, { duration, fill: "both" }));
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
		(cue, index) => cue && motionCue(stage, cue, edges[index]),
	);
	const lay = reduced ? 0 : duration - lengths.at(-1);
	const reveal = { duration: duration - lay, delay: lay, fill: "forwards" };
	trackMotion(
		deck,
		[
			{ visibility: "visible", opacity: 0 },
			{ visibility: "visible", opacity: 1 },
		],
		reveal,
	);
	if (reduced) {
		const badge = readDeckBadge(deck);
		trackMotion(badge, [{ visibility: "hidden" }, { visibility: "hidden" }], {
			duration,
		});
	}
	if (at !== undefined) {
		freezeTableMotion(true);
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
		removeShuffle(table, deck, layers, stage);
	}
}
export function pileMoveOrigin(move) {
	if (!move) return null;
	const source =
		move.from === "deck"
			? readDeckStack(table, $)
			: readDealFaces(table, $, $$, cardOf).get(move.card)?.face;
	return source == null ? undefined : readFlightBounds(source);
}

export async function movePileCard(t, move, origin) {
	if (!origin?.width || skipCardFlight()) return;
	let face = readPileFace(table, $, move.card);
	if (face && readFlightBounds(face).width) {
		paintPileFlight(face, true);
		try {
			await cardFlight(
				face,
				pileFlightFrames(delta(origin, readFlightBounds(face))),
				move.kind,
			);
		} finally {
			paintPileFlight(face, false);
		}
		return;
	}
	// A rebuild can empty the pile before the last move into it is painted.
	const pile = readPileStack(table, $);
	face = playElement("span", "pile-flight");
	mountPileFlight(pile, face, move.card, (face) =>
		drawMovingFace(face, t.cardPlaces[move.card], t),
	);
	try {
		await cardFlight(
			face,
			pileFlightFrames(delta(origin, readFlightBounds(face))),
			move.kind,
		);
	} finally {
		removeFlight(face);
	}
}

function drawMovingFace(face, card, position) {
	if (position.collect)
		paintCardMarkup(
			face,
			readBoardViews().collectFace(card, {
				service: collectServices.get(card.service),
				word,
				suitWord,
				escape: formatHtmlText,
			}),
		);
	else paintPhysicalCard(face, card, position);
}

export function previewShuffle(at) {
	const position = playing.table;
	rememberTableScene(
		readScene(position, [{ type: "rebuilt", ids: position.zones.deck }]),
	);
	paintTableOwl(position, playing.actions(), null);
	startTableMotion(
		() => shufflePile({ at }),
		showGameProblem,
		() => {
			rememberTableScene(readScene(playing.table, []));
			paintTableOwl(playing.table, playing.actions(), null);
			paintDeckArrow(readTableScene().deckArrow);
		},
	);
}
export function measureHandsBeforeDraw() {
	return new Map(
		[...readDealFaces(table, $, $$, cardOf)].map(([id, { face }]) => [
			id,
			readFlightBounds(face),
		]),
	);
}

export async function moveOpeningDeal(moves, { started }) {
	const kind = moves[0].kind;
	if (started && kind === "deal") await lightUp();
	const flight = moveToSlots(
		moves.map((move) => move.card),
		kind,
		null,
		receiveHandCard,
	);
	beginOpeningDeal(table);
	await flight;
	finishOpeningDeal(table);
	layOutTable();
}

// Flight lives over the table so a scrolling hand can clip cards at rest and still show the full deal.
export function moveToSlots(ids, kind, beforeDraw, onArrival) {
	if (!ids.length || skipCardFlight()) {
		ids.forEach((id) => {
			onArrival?.(id);
		});
		return Promise.resolve();
	}
	const deck = readDeckStack(table, $);
	const source = readDeckLaunchBounds(deck, table, $);
	const board = readFlightBounds(table);
	const handWidth = readHandFlightWidth(table);
	const faces = readDealFaces(table, $, $$, cardOf);
	const cards = ids.flatMap((id) => {
		const destination = faces.get(id);
		if (!destination) return [];
		if (beforeDraw) showDrawingCard(destination);
		return [{ id, ...measureDealFace(destination) }];
	});
	const { duration, easing } = flightTiming(kind);
	const stagger = Math.min(
		Math.max(0, readMilliseconds("--dur-deal") - duration) /
			Math.max(cards.length - 1, 1),
		readMilliseconds("--dur-deal-step"),
	);
	if (beforeDraw) {
		const slots = new Set(
			ids.flatMap((id) => (faces.has(id) ? [faces.get(id).slot] : [])),
		);
		makeRoomForDraws(faces, slots, beforeDraw, {
			duration: duration + stagger * Math.max(0, cards.length - 1),
			easing,
		});
	}
	return Promise.all(
		cards.map(({ id, face, box, inSlot }, index) => {
			const flight = playElement("div", "dealing-card");
			const clone = attachDealFlight(table, flight, face, id);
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
			const offset = delta(
				beforeDraw?.get(id) ?? source,
				readFlightBounds(flight),
			);
			const delay = index * stagger;
			const timing = { duration, delay, easing, fill: "backwards" };
			const landed = cardFlight(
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
			trackMotion(face, [{ opacity: 0 }, { opacity: 0 }], timing);
			if (soundOn) motionCue(flight, "deal", delay);
			return landed.finally(() => {
				removeFlight(flight);
				onArrival?.(id);
			});
		}),
	);
}
export function initializeTableMotion() {
	tableAnimations = new Set();
	tableMotionDone = Promise.resolve();
	motionBusy = false;
	motionFrozen = false;
	motionSnapped = false;
}

function skipCardFlight() {
	return readReducedMotion();
}

function flightTiming(kind) {
	if (!["play", "take", "deal", "board-deal", "discard", "drop"].includes(kind))
		throw new Error("Unknown card flight " + kind);
	return {
		duration: readMilliseconds(
			kind === "board-deal" ? "--dur-board-card" : "--dur-card-move",
		),
		easing: readToken("--e-out"),
	};
}

function motionCue(element, cue, delay) {
	if (!soundOn) return;
	if (!delay) return play(cue);
	const clock = trackMotion(element, [], { duration: delay });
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
	].slice(-SHUFFLE_LAYERS);
}

function cardFlight(element, frames, kind, timing = {}) {
	return trackMotion(element, frames, {
		...flightTiming(kind),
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

function makeRoomForDraws(faces, slots, before, timing) {
	for (const [id, { face, slot }] of faces) {
		const was = before.get(id);
		if (!was?.width || !slots.has(slot)) continue;
		const { x, y } = delta(was, readFlightBounds(face));
		if (!x && !y) continue;
		const held = { translate: x + "px " + y + "px" };
		trackMotion(
			face,
			[held, { ...held, offset: FLIGHT_MIDPOINT }, { translate: "0px 0px" }],
			timing,
		);
	}
}

function pileFlightFrames(from) {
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
