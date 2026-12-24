// The logo keeps a press during its entrance and replays after the entrance finishes.
import { readQuizElement } from "../../../adapters/core.mjs";
const ENTRANCE = "masthead-aerostat-rise";
const REPLAY = "masthead-again";

export function bindLogoReplay() {
	const aerostat = readQuizElement(".masthead-large .masthead-aerostat");
	if (!aerostat) return;
	let replayAfterEntrance = false;
	let isReplaying = false;
	const startLogoReplay = () => {
		isReplaying = true;
		aerostat.classList.add("is-up", "is-again");
	};
	aerostat.addEventListener("animationend", (event) => {
		if (event.target !== aerostat) return;
		if (event.animationName === ENTRANCE) {
			aerostat.classList.add("is-up");
			if (replayAfterEntrance) startLogoReplay();
			replayAfterEntrance = false;
		}
		if (event.animationName === REPLAY) {
			isReplaying = false;
			aerostat.classList.remove("is-again");
		}
	});
	aerostat.closest("svg").addEventListener("click", () => {
		if (isReplaying) return;
		if (
			aerostat
				.getAnimations()
				.some(
					(animation) =>
						animation.animationName === ENTRANCE &&
						(animation.pending || animation.playState === "running"),
				)
		)
			replayAfterEntrance = true;
		else startLogoReplay();
	});
}
