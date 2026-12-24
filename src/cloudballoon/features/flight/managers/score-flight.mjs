// Score changes drive the same scene in questions, verdicts and reports.

import { readQuizElement, world } from "../../../adapters/page-elements.mjs";
import { writeWord } from "../../../adapters/script-words.mjs";
import {
	paintEnding,
	paintEndingFinished,
	paintFlightScore,
	paintInitialScore,
	paintLanding,
	paintLandingFinished,
	paintSunMotion,
	paintSunMotionFinished,
	paintSunReset,
} from "../views/score-flight.mjs";

let sunMotion = null;

let rays;

const showSunMotion = (motion) => {
	sunMotion = motion;
	paintSunMotion(world, motion);
};

const stopSunMotion = (motion) => {
	if (sunMotion === motion) sunMotion = null;
	paintSunMotionFinished(world, motion);
};

export const startEnding = () => paintEnding(world);

export const stopEnding = () => paintEndingFinished(world);

export const showLanding = () => paintLanding(world);

export const showFlightScore = (projection) =>
	paintFlightScore({
		...projection,
		world,
		flag: readQuizElement(".flag-number"),
		writeWord,
	});

export const showSunVerdict = (isRight) => {
	paintSunReset(world);
	showSunMotion(isRight ? "sun-right" : "sun-wrong");
};

export const showSunRays = () => {
	showSunMotion("sun-right");
};

export const isSunMoving = () => sunMotion !== null;

export const showInitialScore = () => {
	sunMotion = null;
	paintInitialScore(world);
};

export const replaySummitRays = () => {
	const turns = rays
		.getAnimations()
		.find((animation) => animation.animationName === "rays-round");
	if (turns?.playState === "finished") turns.play();
};

export const bindScoreFlightEndings = () => {
	rays = readQuizElement(".rays");
	rays.addEventListener("animationend", () => stopSunMotion("sun-right"));
	readQuizElement(".pass").addEventListener("animationend", () =>
		stopSunMotion("sun-wrong"),
	);
	readQuizElement(".flag-cloth").addEventListener("animationend", () =>
		paintEndingFinished(world),
	);
	readQuizElement("main").addEventListener("animationend", (event) => {
		if (event.animationName === "land") paintLandingFinished(world);
	});
};
