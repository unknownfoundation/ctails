import { readPageScreen } from "../../../shared/page-screen.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
export function paintAwardLength(end, at, length) {
	end.style.setProperty("--award-all-at", at);
	end.style.setProperty("--award-all-length", length);
}

export function paintAwardMotionStart(end) {
	const _layoutWidth = end.offsetWidth;
	end.classList.add("end-animated");
}

export const paintAwardMotionEnd = (end) =>
	end.classList.remove("end-animated");

export const isAwardMotionShown = (end) =>
	end?.classList.contains("end-animated");

export const isEndingScreenShown = (main) =>
	readPageScreen(main) === PAGE_SCREEN.end;
