// The deck, pile, lantern and take arrow reserve room through every turn.
import {
	ARRANGEMENT_UNFITTED,
	FOOT_SEAT_PLACE,
	LEFT_SEAT_PLACE,
	RIGHT_SEAT_PLACE,
	TOP_SEAT_PLACE,
} from "../../../../consts/game-vocabulary.mjs";
import { calculateTurnCardWidth } from "./hand-rows.mjs";
import { calculateBottomEdge, calculateRightEdge } from "./table-geometry.mjs";

// The lantern's light lies opposite the deck, its centre on the deck's middle line, at the centre's right end; the lantern
// stands with its foot on that centre, so it rises above the line.
const calculateLanternTop = ({ config, deckHeight, width, height }) => {
	return (deckHeight - height) / 2 - width * config.centre.lanternFootShare;
};

const calculateTurnHandHeight = (config, waitingWidth, tiltDown) => {
	return (
		calculateTurnCardWidth(config, waitingWidth) * config.cardHeightShare +
		tiltDown
	);
};

export const calculateDeckArrowBox = (config, deck) => {
	const { size, travel } = config.centre.deckArrow;
	const height = size + travel;
	return {
		x: deck.x + (deck.width - size) / 2,
		y: deck.y - config.air - height,
		width: size,
		height,
	};
};

const buildMiddleObjects = ({ config, box, gap, deck, width, height }) => {
	const lantern = {
		x: calculateRightEdge(box) - width,
		y:
			deck.y +
			calculateLanternTop({ config, deckHeight: deck.height, width, height }),
		width,
		height,
	};
	const top = Math.min(box.y, lantern.y);
	return {
		box: {
			x: box.x,
			y: top,
			width: box.width,
			height:
				Math.max(calculateBottomEdge(box), calculateBottomEdge(lantern)) - top,
		},
		gap,
		deck,
		arrow: calculateDeckArrowBox(config, deck),
		pile: { ...deck, x: calculateRightEdge(deck) + gap },
		lantern,
	};
};

export const calculateMiddlePlacement = ({
	config,
	scene,
	top,
	foot,
	hasTopHand,
}) => {
	const { cardWidth, waitingWidth, bark } = scene;
	const { labelHeight, gapShare, lanternShare, lanternAspect, deckArrow } =
		config.centre;
	const height = waitingWidth * config.cardHeightShare + labelHeight;
	const gap = Math.round(cardWidth * gapShare);
	const lanternWidth = cardWidth * lanternShare,
		lanternHeight = lanternWidth * lanternAspect;
	const width = 2 * (waitingWidth + gap) + lanternWidth,
		line = Math.max(
			height + config.air + deckArrow.size + deckArrow.travel,
			lanternHeight,
		);
	const bandMiddle = (top.outerLine + foot.outerLine) / 2;
	const lanternTop = calculateLanternTop({
		config,
		deckHeight: height,
		width: lanternWidth,
		height: lanternHeight,
	});
	const topHandBottom =
		top.outerLine +
		calculateTurnHandHeight(config, waitingWidth, scene.tilt.down);
	const y = Math.max(
		bandMiddle - line / 2,
		top.outerLine + scene.cardHeight + config.centre.topClearance,
		hasTopHand
			? topHandBottom + config.airToMiddle + height - lanternTop - line
			: 0,
	);
	const box = { x: bark.x - width / 2, y, width, height: line };
	const deck = {
		x: box.x,
		y: calculateBottomEdge(box) - height,
		width: waitingWidth,
		height,
	};
	return buildMiddleObjects({
		config,
		box,
		gap,
		deck,
		width: lanternWidth,
		height: lanternHeight,
	});
};

// Size the hands against their reserved middle first. The drawn centre can use
// the space between those lanes without taking room from any hand.
export const calculateMiddleSpread = (config, scene, plateHeights) => {
	const { centre, seats, tilt, bark, cardWidth, waitingWidth } = scene;
	const top = seats.find((seat) => seat.at === TOP_SEAT_PLACE);
	if (!(centre && top) || config.arrangement === ARRANGEMENT_UNFITTED)
		return centre;
	const foot = seats.find((seat) => seat.at === FOOT_SEAT_PLACE);
	const left = seats.find((seat) => seat.at === LEFT_SEAT_PLACE);
	const rightSeat = seats.find((seat) => seat.at === RIGHT_SEAT_PLACE);
	const reach =
		Math.min(
			left ? bark.x - left.lane[1] : bark.x,
			rightSeat ? rightSeat.lane[0] - bark.x : scene.box.width - bark.x,
		) -
		tilt.across -
		config.airToMiddle;
	const { deck: oldDeck, lantern: oldLantern } = centre;
	const availableGap = reach - (oldDeck.width * 2 + oldLantern.width) / 2;
	const gap = Math.min(
		Math.round(cardWidth * config.centre.spreadGapShare),
		Math.max(centre.gap, availableGap),
	);
	const width = 2 * (oldDeck.width + gap) + oldLantern.width;
	const lanternHeight = oldLantern.height;
	const height = Math.max(oldDeck.height, lanternHeight);
	const calculatePlateMiddle = (seat) =>
		seat.plate.y + (plateHeights[seat.index] ?? seat.plate.height) / 2;
	const midpoint = (calculatePlateMiddle(top) + calculatePlateMiddle(foot)) / 2;
	const handHeight = calculateTurnHandHeight(config, waitingWidth, tilt.down);
	const highestDeck = top.outerLine + handHeight + config.airToMiddle;
	const lowestBottom = foot.outerLine - handHeight - config.airToMiddle;
	const y = Math.min(
		lowestBottom - height,
		Math.max(highestDeck, midpoint - height / 2),
	);
	if (y < highestDeck) return centre;
	const box = { x: bark.x - width / 2, y, width, height };
	const deck = {
		x: box.x,
		y: box.y + (height - oldDeck.height) / 2,
		width: oldDeck.width,
		height: oldDeck.height,
	};
	const spread = buildMiddleObjects({
		config,
		box,
		gap,
		deck,
		width: oldLantern.width,
		height: lanternHeight,
	});
	return spread.box.y >= highestDeck ? spread : centre;
};
