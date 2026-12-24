// Paint the gather, riffles and lay under the table's single animation clock.

import { findElement, table } from "../../../adapters/board-page.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import {
	SHUFFLE_DECK_SHARE,
	SHUFFLE_FIRST_RELEASE_SHARE,
	SHUFFLE_LAYER_COUNT,
	SHUFFLE_PILE_SHARE,
	SHUFFLE_RELEASE_SPREAD_SHARE,
	SHUFFLE_SPLIT_SHARE,
	SHUFFLE_STACK_SHARE,
} from "../../../config/table-motion.mjs";
import {
	SOUND_COUNT,
	SOUND_DEAL,
	SOUND_FLIP,
	SOUND_KNOCK,
	SOUND_RIFFLE,
	ZONE_DECK,
	ZONE_PILE,
} from "../../../consts/game-vocabulary.mjs";
import {
	readDeckStack,
	readFlightBounds,
	readPileStack,
} from "../adapters/flight-places.mjs";
import {
	buildTableElement,
	readDeckBadge,
} from "../adapters/table-elements.mjs";
import {
	paintShuffleFace,
	paintShuffleRemoval,
	paintShuffleStage,
} from "../views/card-flight.mjs";

// Gather, turn, riffle twice, settle, lay and count. The release beats keep the fall tied to the same path.
const shuffleBeats = [
	{
		durationToken: "--duration-5",
		alongShare: SHUFFLE_PILE_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
	},
	{
		durationToken: "--duration-3",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_FLIP,
	},
	{
		durationToken: "--duration-3",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		turnFace: true,
		cue: SOUND_RIFFLE,
	},
	{
		durationToken: "--duration-4",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_SPLIT_SHARE,
		isFall: true,
	},
	{
		durationToken: "--duration-3",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_RIFFLE,
	},
	{
		durationToken: "--duration-4",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_SPLIT_SHARE,
		isFall: true,
	},
	{
		durationToken: "--duration-2",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_KNOCK,
	},
	{
		durationToken: "--duration-5",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
	},
	{
		durationToken: "--duration-2",
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_DEAL,
	},
	{
		alongShare: SHUFFLE_DECK_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_COUNT,
	},
];

const reducedShuffleBeats = [
	{
		durationToken: "--duration-3",
		alongShare: SHUFFLE_PILE_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
	},
	{
		alongShare: SHUFFLE_PILE_SHARE,
		spreadShare: SHUFFLE_STACK_SHARE,
		cue: SOUND_COUNT,
	},
];

const buildShuffleFrames = ({
	cardIndex,
	count,
	reduced,
	beats,
	x,
	y,
	to,
	edges,
	lengths,
	duration,
}) => {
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
	const faceTurn = `rotateY(${readToken("--turn")})`;
	const path = beats.map(({ alongShare, spreadShare, turnFace, isFall }) => {
		const turn = turnFace ? faceTurn : "";
		return formatFlightTransform(alongShare, spreadShare, isFall ? tilt : turn);
	});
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
		for (const [beat, frame] of beats.entries()) {
			if (!frame.isFall) continue;
			frames.push({
				transform: path[beat],
				offset: (edges[beat] + lengths[beat] * release) / duration,
				easing: readToken("--easing-out"),
			});
		}
		frames.sort((first, second) => first.offset - second.offset);
	}
	return frames;
};

const selectShuffleCards = (recycled, prior) => {
	return [
		...recycled.filter((id) => !prior.includes(id)),
		...prior.filter((id) => recycled.includes(id)),
	].slice(-SHUFFLE_LAYER_COUNT);
};

export const startPileShuffleMotion = async (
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
) => {
	const deck = readDeckStack(table, findElement);
	const pile = readPileStack(table, findElement);
	const stage = buildTableElement("span", "shuffle-stage");
	paintShuffleStage(table, deck, stage);
	const reduced = shouldSkipCardFlight();
	const beats = reduced ? reducedShuffleBeats : shuffleBeats;
	const lengths = beats
		.slice(0, -1)
		.map(({ durationToken }) => readMilliseconds(durationToken));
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
		cards ?? position.zones[ZONE_DECK],
		readPreviousView()?.zones[ZONE_PILE] ?? [],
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
			beats,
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
	const cues = beats.map(
		({ cue }, index) => cue && startMotionCue(stage, cue, edges[index]),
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
};
