// The last visible cloud ends the entrance, including the second pair on desktop.
import { world } from "../../../adapters/core.mjs";
import { scheduleFrame } from "../../../adapters/browser-time.mjs";
import { showSunVerdict } from "./score-flight.mjs";

export function bindQuizEntrance({ shouldPartClouds, readLastCloud }) {
	scheduleFrame(() => scheduleFrame(() => world.classList.add("settled")));
	if (shouldPartClouds) {
		world.classList.add("entering");
		const showPartingClouds = () =>
			scheduleFrame(() => world.classList.add("parted"));
		if (document.readyState === "complete") showPartingClouds();
		else window.addEventListener("load", showPartingClouds, { once: true });
		const lastCloud = readLastCloud();
		lastCloud.addEventListener(
			"animationend",
			() => {
				world.classList.remove("entering", "parted");
				showSunVerdict(true);
			},
			{ once: true },
		);
	}
}
