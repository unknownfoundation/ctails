// Animation time is the single clock for faces, masks and sound receipts.
import { suitWord } from "../../../shared/suit-words.mjs";
import { readMilliseconds, readToken } from "./token-reads.mjs";
import {
	table,
	$,
	SOUND_KNOCK,
	pageDocument,
	$$,
} from "../../../board-page.mjs";
import { soundOn, play } from "./sound-cues.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { playing, collectServices } from "./table-opening.mjs";
import {
	FRONT_STACK,
	PILE_STACK,
	HAND_CARD_ITEM,
	SEAT,
	HAND_TOGGLE,
	FLASH_PLACES,
	OPENING_DEAL,
	TABLE_CENTRE,
	SEAT_IS_TURN,
} from "../../../consts/table-markup.mjs";
import { playElement, paintPhysicalCard } from "./question-window.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { delta } from "./flight-geometry.mjs";
import { cardOf } from "./card-names.mjs";
import { layOutTable } from "./table-scenery.mjs";

let readPreviousView;
let rememberTableScene;
let readScene;
let paintTableOwl;
let readTableScene;
let lightUp;
let receiveHandCard;

export function connectTableMotion({
	readPreviousView: readPreviousViewInput,
	rememberTableScene: rememberTableSceneInput,
	readScene: readSceneInput,
	paintTableOwl: paintTableOwlInput,
	readTableScene: readTableSceneInput,
	lightUp: lightUpInput,
	receiveHandCard: receiveHandCardInput,
}) {
	readPreviousView = readPreviousViewInput;
	rememberTableScene = rememberTableSceneInput;
	readScene = readSceneInput;
	paintTableOwl = paintTableOwlInput;
	readTableScene = readTableSceneInput;
	lightUp = lightUpInput;
	receiveHandCard = receiveHandCardInput;
}

const SHUFFLE_LAYERS = 7;
const SHUFFLE_FALLS = [3, 5];
let tableAnimations;
export let tableMotionDone;
export let motionBusy;
let motionFrozen;
let motionSnapped;
export function trackMotion(element, frames, timing) {
	return trackTableAnimation(element.animate(frames, timing));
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
	table.setAttribute("data-moving", "");
	tableMotionDone = Promise.resolve()
		.then(paint)
		.catch(onError)
		.finally(() => {
			motionBusy = false;
			motionSnapped = false;
			table.removeAttribute("data-moving");
			table.removeAttribute("data-rebuilding");
			settled?.();
		});
}
export function settleHandover() {
	if (!skipCardFlight())
		return trackMotion(table, [], { duration: readMilliseconds("--d-2") })
			.finished;
}
export function paintDeckArrow(shown) {
	const arrow = $(".deck-arrow", table);
	arrow.hidden = !shown;
	arrow.toggleAttribute("data-bobs", shown && !skipCardFlight());
}

export async function shufflePile({
	at,
	cards,
	position = playing.table,
} = {}) {
	const deck = $(FRONT_STACK, table);
	const pile = $(PILE_STACK, table);
	const stage = playElement("span", "shuffle-stage");
	deck.after(stage);
	const stack = stage;
	table.setAttribute("data-rebuilding", "");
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
	const to = deck.getBoundingClientRect();
	const from = pile.getBoundingClientRect();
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
		layer.setAttribute("aria-hidden", "true");
		layer.dataset.card = gathered[i];
		const card = position.cardPlaces[gathered[i]];
		const face = playElement("span", "shuffle-face");
		if (position.collect)
			face.innerHTML = window.CTales.forestBoards.collectFace(card, {
				service: collectServices.get(card.service),
				word,
				suitWord,
				escape: formatHtmlText,
			});
		else paintPhysicalCard(face, card, position);
		layer.append(face);
		stack.prepend(layer);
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
			const release = 0.12 + (0.42 * i) / Math.max(1, count - 1);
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
		(cue, index) => cue && motionCue(stack, cue, edges[index]),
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
		const badge = deck.querySelector(".deck-left");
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
		layers.forEach((layer) => {
			layer.remove();
		});
		stage?.remove();
		deck
			.getAnimations()
			.filter((a) => a.effect.getKeyframes().some((frame) => frame.visibility))
			.forEach((a) => {
				a.cancel();
			});
		table.removeAttribute("data-rebuilding");
	}
}
export function pileMoveOrigin(move) {
	if (!move) return null;
	const source =
		move.from === "deck"
			? $(FRONT_STACK, table)
			: findDealFaces().get(move.card)?.face;
	return source?.getBoundingClientRect();
}

export async function movePileCard(t, move, origin) {
	if (!origin?.width || skipCardFlight()) return;
	let face = $(
		'.pile-stack [data-card="' + CSS.escape(move.card) + '"]',
		table,
	);
	if (face?.getBoundingClientRect().width) {
		face.classList.add("in-flight");
		try {
			await cardFlight(face, pileFlightFrames(delta(origin, face)), move.kind);
		} finally {
			face.classList.remove("in-flight");
		}
		return;
	}
	// A rebuild can empty the pile before the last move into it is painted.
	const pile = $(PILE_STACK, table);
	face = playElement("span", "pile-flight");
	face.dataset.card = move.card;
	if (t.collect)
		face.innerHTML = window.CTales.forestBoards.collectFace(
			t.cardPlaces[move.card],
			{
				service: collectServices.get(t.cardPlaces[move.card].service),
				word,
				suitWord,
				escape: formatHtmlText,
			},
		);
	else paintPhysicalCard(face, t.cardPlaces[move.card], t);
	pile.append(face);
	try {
		await cardFlight(face, pileFlightFrames(delta(origin, face)), move.kind);
	} finally {
		face.remove();
	}
}

export function previewShuffle(at) {
	const position = playing.table;
	rememberTableScene(
		readScene(position, [{ type: "rebuilt", ids: position.zones.deck }]),
	);
	paintTableOwl(position, playing.actions(), null, pageDocument.activeElement);
	startTableMotion(
		() => shufflePile({ at }),
		showGameProblem,
		() => {
			rememberTableScene(readScene(playing.table, []));
			paintTableOwl(
				playing.table,
				playing.actions(),
				null,
				pageDocument.activeElement,
			);
			paintDeckArrow(readTableScene().deckArrow);
		},
	);
}
export function measureHandsBeforeDraw() {
	return new Map(
		[...findDealFaces()].map(([id, { face }]) => [
			id,
			face.getBoundingClientRect(),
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
	table.removeAttribute("data-before-deal");
	await flight;
	table.removeAttribute(OPENING_DEAL);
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
	const deck = $(FRONT_STACK, table);
	const source = (
		deck.getClientRects().length ? deck : $(TABLE_CENTRE, table)
	).getBoundingClientRect();
	const board = table.getBoundingClientRect();
	const handWidth = parseFloat(
		getComputedStyle(table).getPropertyValue("--table-hand-width"),
	);
	const faces = findDealFaces();
	const cards = ids.flatMap((id) => {
		const destination = faces.get(id);
		if (!destination) return [];
		if (
			beforeDraw &&
			destination.slot.scrollWidth > destination.slot.clientWidth
		) {
			destination.face.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: "instant",
			});
		}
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
			const clone = face.cloneNode(true);
			flight.dataset.card = id;
			flight.inert = true;
			flight.setAttribute("aria-hidden", "true");
			flight.append(clone);
			table.append(flight);
			const width = inSlot ? box.width : handWidth || source.width;
			flight.style.setProperty("--cw", width + "px");
			// the flying copy stands outside its hand: it carries where it lands, so a card bound for the hand in turn draws
			// a Collect icon at that hand's size from the first frame and never grows as it lands (seat.css)
			if (face.closest?.(SEAT_IS_TURN)) flight.dataset.toTurn = "";
			flight.style.inlineSize = width + "px";
			const height = inSlot ? box.height : clone.getBoundingClientRect().height;
			flight.style.blockSize = height + "px";
			flight.style.left =
				box.left + (box.width - width) / 2 - board.left + "px";
			flight.style.top = box.top + (box.height - height) / 2 - board.top + "px";
			const offset = delta(beforeDraw?.get(id) ?? source, flight);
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
					{ offset: 0.2, opacity: 1 },
					{ transform: inSlot ? "none" : "scale(.6)", opacity: inSlot ? 1 : 0 },
				],
				kind,
				timing,
			);
			// the card in its slot stays hidden until its flying copy lands on it, so no face shows before the card arrives
			trackMotion(face, [{ opacity: 0 }, { opacity: 0 }], timing);
			if (soundOn) motionCue(flight, "deal", delay);
			return landed.finally(() => {
				flight.remove();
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
	return window.matchMedia(readToken("--q-reduced-motion")).matches;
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

function findDealFaces() {
	const hands = $$(HAND_CARD_ITEM, table).flatMap((row) => {
		const seat = row.closest(SEAT);
		return seat.hidden
			? []
			: [
					[
						row.dataset.card,
						{
							face: cardOf(row),
							slot: row.parentElement,
							fallback: $(HAND_TOGGLE, seat),
						},
					],
				];
	});
	const board = $$(FLASH_PLACES, table).map((row) => [
		row.dataset.card,
		{ face: row.firstElementChild, slot: row, fallback: row },
	]);
	return new Map([...hands, ...board]);
}

function measureDealFace({ face, slot, fallback }) {
	const box = face.getBoundingClientRect();
	const bounds = slot.getBoundingClientRect();
	const inSlot =
		box.width && box.left >= bounds.left && box.right <= bounds.right;
	// A scrolled card lands in its hand. A folded hand receives it at the control that opens it.
	const target = bounds.width ? bounds : fallback.getBoundingClientRect();
	return { face, box: inSlot ? box : target, inSlot };
}

function makeRoomForDraws(faces, slots, before, timing) {
	for (const [id, { face, slot }] of faces) {
		const was = before.get(id);
		if (!was?.width || !slots.has(slot)) continue;
		const { x, y } = delta(was, face);
		if (!x && !y) continue;
		const held = { translate: x + "px " + y + "px" };
		trackMotion(
			face,
			[held, { ...held, offset: 0.5 }, { translate: "0px 0px" }],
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
			offset: 0.5,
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
		{ offset: 0.85, transform: "translate(0," + readToken("--lay-rise") + ")" },
		{ transform: "none" },
	];
}
