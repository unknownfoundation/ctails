// The pile is the point of origin for the throw and its suit choice.
import { focusPlay } from "./focus.mjs";
import { findElement, table } from "../../../board-page.mjs";
import { gameData } from "../../../game-tables.mjs";
import { calculateFlightDisplacement } from "./flight-geometry.mjs";
import { startAnimation } from "./motion-lifecycle.mjs";
import { readPixels, readToken } from "../../../adapters/token-reads.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	readFlightBounds,
	readPileOrigin,
	readSuitButton,
	readSuitWindow,
	readTopPileCard,
} from "../adapters/flight-places.mjs";
import { readQuestionBody } from "../views/question-panel.mjs";

let readViewportHeight;

export function bindPileMotion({ readViewportHeight: readHeight }) {
	readViewportHeight = readHeight;
}

export function showSuitChoice() {
	focusPlay(readSuitButton(table, findElement));
	startPileFlight(readSuitWindow(table, findElement));
}
export function startLastCardQuestionMotion(landed) {
	return startPileFlight(questionWindow, landed, "--last-card-question-time");
}

export function startLastCardVerdictMotion() {
	return startAnimation({
		element: readQuestionBody(questionWindow, findElement),
		frames: [{ opacity: 0 }, { opacity: 1 }],
		durationToken: "--last-card-verdict-time",
		easingToken: "--easing-out",
	});
}

export function startLastCardQuestionFold() {
	return startAnimation({
		element: questionWindow,
		frames: [
			{ transform: "none", opacity: 1 },
			{ transform: "scale(.9)", opacity: 0 },
		],
		durationToken: "--last-card-fold-time",
		easingToken: "--easing-out",
	});
}

// The suit choice unfolds from the centre card.
function startPileFlight(element, from, duration = "--dur-open") {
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
}
