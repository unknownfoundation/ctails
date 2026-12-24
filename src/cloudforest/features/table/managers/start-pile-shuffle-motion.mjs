// Paint the gather, riffles and lay under the table's single animation clock.
import {
	shuffleFallsIndex,
	SHUFFLE_LAYER_COUNT,
	SHUFFLE_FIRST_RELEASE_SHARE,
	SHUFFLE_RELEASE_SPREAD_SHARE,
} from "../../../config/table-motion.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { table, findElement, SOUND_KNOCK } from "../../../board-page.mjs";
import { buildTableElement } from "./question-window.mjs";
import {
	readDeckStack,
	readPileStack,
	readFlightBounds,
} from "../adapters/flight-places.mjs";
import {
	paintShuffleStage,
	paintShuffleFace,
	readDeckBadge,
	paintShuffleRemoval,
} from "../views/card-flight.mjs";

export async function startPileShuffleMotion(
	{ at, cards, position },
	{
		readPreviousView,
		shouldSkipCardFlight,
		startTrackedMotion,
		startMotionCue,
		applyTableMotionFreeze,
		readAnimations,
		applyMovingCardFace,
	},
) {
	const deck = readDeckStack(table, findElement);
	const pile = readPileStack(table, findElement);
	const stage = buildTableElement("span", "shuffle-stage");
	paintShuffleStage(table, deck, stage);
	const reduced = shouldSkipCardFlight();
	const lengths = (
		reduced
			? ["--duration-3"]
			: [
					"--duration-5",
					"--duration-3",
					"--duration-3",
					"--duration-4",
					"--duration-3",
					"--duration-4",
					"--duration-2",
					"--duration-5",
					"--duration-2",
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
		const layer = buildTableElement("span", "card-back shuffle-card");
		const card = position.cardPlaces[gathered[i]];
		const face = paintShuffleFace({
			stage,
			layer,
			id: gathered[i],
			buildTableElement,
			drawFace: (movingFace) => applyMovingCardFace(movingFace, card, position),
		});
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
		const frames = buildShuffleFrames({
			cardIndex: i,
			count,
			reduced,
			x,
			y,
			to,
			edges,
			lengths,
			duration,
		});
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
		(cue, index) => cue && startMotionCue(stage, cue, edges[index]),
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
		for (const animation of readAnimations())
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
		paintShuffleRemoval({ table, deck, layers, stage });
	}
}

function buildShuffleFrames({
	cardIndex,
	count,
	reduced,
	x,
	y,
	to,
	edges,
	lengths,
	duration,
}) {
	const split = cardIndex % 2 ? 1 : -1;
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
				easing: index === 0 ? "linear" : readToken("--easing-out"),
			}));
	if (!reduced) {
		const release =
			SHUFFLE_FIRST_RELEASE_SHARE +
			(SHUFFLE_RELEASE_SPREAD_SHARE * cardIndex) / Math.max(1, count - 1);
		for (const beat of shuffleFallsIndex) {
			frames.push({
				transform: path[beat],
				offset: (edges[beat] + lengths[beat] * release) / duration,
				easing: readToken("--easing-out"),
			});
		}
		frames.sort((first, second) => first.offset - second.offset);
	}
	return frames;
}
function selectShuffleCards(recycled, prior) {
	return [
		...recycled.filter((id) => !prior.includes(id)),
		...prior.filter((id) => recycled.includes(id)),
	].slice(-SHUFFLE_LAYER_COUNT);
}
