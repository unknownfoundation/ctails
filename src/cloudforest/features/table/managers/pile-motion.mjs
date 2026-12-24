// The pile is the point of origin for the throw and its suit choice.

import { findElement, table } from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { readPixels, readToken } from "../../../adapters/token-reads.mjs";
import { QUESTION_FOLD_SCALE } from "../../../config/table-motion.mjs";
import {
	readFlightBounds,
	readPileOrigin,
	readTopPileCard,
} from "../adapters/flight-places.mjs";
import { readQuestionBody } from "../adapters/question-controls.mjs";
import { calculateFlightDisplacement } from "../engine/flight-geometry.mjs";
import { startAnimation } from "./motion-lifecycle.mjs";
import { questionWindow } from "./question-window.mjs";

let readViewportHeight;

// The suit choice unfolds from the centre card.
const startPileFlight = (element, from, duration = "--dur-open") => {
	const pile = readTopPileCard(table, findElement);
	const to = readFlightBounds(element);
	let flightOrigin = from ?? readPileOrigin(pile);
	if (!flightOrigin?.width) {
		const tableBounds = readFlightBounds(table),
			pileWidth = readPixels("--card-width-pile");
		flightOrigin = {
			left: tableBounds.left + tableBounds.width / 2 - pileWidth / 2,
			top:
				Math.max(tableBounds.top, 0) +
				Math.min(tableBounds.height, readViewportHeight()) / 2 -
				(pileWidth * gameData.layout.cardHeightShare) / 2,
			width: pileWidth,
			height: pileWidth * gameData.layout.cardHeightShare,
		};
	}
	const { x, y, scale } = calculateFlightDisplacement(flightOrigin, to);
	return startAnimation({
		element,
		frames: [
			{
				transform:
					"translate(" +
					x +
					"px," +
					y +
					"px) scale(" +
					scale +
					") rotate(" +
					readToken("--open-tilt") +
					")",
				opacity: 0,
			},
			{ transform: "none", opacity: 1 },
		],
		durationToken: duration,
		easingToken: "--easing-out",
	});
};

export const bindPileMotion = ({
	readViewportHeight: readViewportHeightInput,
}) => {
	readViewportHeight = readViewportHeightInput;
};

export const startLastCardQuestionMotion = (landed) => {
	return startPileFlight(questionWindow, landed, "--last-card-question-time");
};

export const startLastCardVerdictMotion = () => {
	return startAnimation({
		element: readQuestionBody(questionWindow, findElement),
		frames: [{ opacity: 0 }, { opacity: 1 }],
		durationToken: "--last-card-verdict-time",
		easingToken: "--easing-out",
	});
};

export const startLastCardQuestionFold = () => {
	return startAnimation({
		element: questionWindow,
		frames: [
			{ transform: "none", opacity: 1 },
			{ transform: QUESTION_FOLD_SCALE, opacity: 0 },
		],
		durationToken: "--last-card-fold-time",
		easingToken: "--easing-out",
	});
};
