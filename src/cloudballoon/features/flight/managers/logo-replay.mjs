// The logo keeps a press during its entrance and replays after the entrance finishes.
import { $ } from "../../../adapters/core.mjs";
const ENTRANCE = "masthead-aerostat-rise";
const REPLAY = "mh-again";

export function bindLogoReplay() {
	const aerostat = $(".masthead-large .masthead-aerostat");
	if (!aerostat) return;
	let replayAfterEntrance = false;
	aerostat.addEventListener("animationend", (event) => {
		if (event.target !== aerostat) return;
		if (event.animationName === ENTRANCE) {
			aerostat.classList.add("is-up");
			if (replayAfterEntrance) aerostat.classList.add("is-again");
			replayAfterEntrance = false;
		}
		if (event.animationName === REPLAY) aerostat.classList.remove("is-again");
	});
	aerostat.closest("svg").addEventListener("click", () => {
		if (aerostat.classList.contains("is-again")) return;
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
		else aerostat.classList.add("is-up", "is-again");
	});
}
