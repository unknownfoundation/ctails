// Paint the scene and flag from the flight manager's state.
import { writeLiveScore } from "../../../shared/write-live-score.mjs";

export const paintLanding = (world) => {
	world.classList.remove("landing");
	world.getBoundingClientRect();
	world.classList.add("landing");
};

export const paintFlightScore = ({
	world,
	flag,
	height,
	steps,
	right,
	writeWord,
}) => {
	world.style.setProperty("--balloon-height", height);
	world.style.setProperty("--steps", steps);
	writeLiveScore(flag, right, writeWord);
};

export const paintInitialScore = (world) => {
	world.style.setProperty("--balloon-height", 0);
	world.classList.remove("ending", "landing", "sun-right", "sun-wrong");
};

export const paintEnding = (world) => {
	world.classList.add("ending");
};

export const paintEndingFinished = (world) => {
	world.classList.remove("ending");
};

export const paintSunReset = (world) => {
	world.classList.remove("sun-right", "sun-wrong");
	world.getBoundingClientRect();
};

export const paintSunMotion = (world, motion) => {
	world.classList.add(motion);
};

export const paintSunMotionFinished = (world, motion) => {
	world.classList.remove(motion);
};

export const paintLandingFinished = (world) => {
	world.classList.remove("landing");
};
