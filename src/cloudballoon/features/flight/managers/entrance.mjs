// The last visible cloud ends the entrance, including the second pair on desktop.
import { $, world } from "../../../adapters/core.mjs";
import { scheduleFrame } from "../../../adapters/browser-time.mjs";
import { animateSunVerdict } from "./score-flight.mjs";

export function bindQuizEntrance({ shouldPartClouds }) {
	scheduleFrame(() => scheduleFrame(() => world.classList.add("settled")));
	if (shouldPartClouds) {
		world.classList.add("entering");
		const partClouds = () => scheduleFrame(() => world.classList.add("parted"));
		if (document.readyState === "complete") partClouds();
		else window.addEventListener("load", partClouds, { once: true });
		const lastCloud =
			getComputedStyle($(".parting-desktop")).display === "none"
				? $(".parting-cloud-right")
				: $(".desktop-parting-cloud-tall");
		lastCloud.addEventListener(
			"animationend",
			() => {
				world.classList.remove("entering", "parted");
				animateSunVerdict(true);
			},
			{ once: true },
		);
	}
}
