// The last visible cloud ends the entrance, including the second pair on desktop.
import { $, frozen, world } from "../../../adapters/core.mjs";
import { dialogAt } from "../../quiz/managers/review-address.mjs";
import { animateSunVerdict } from "./score-flight.mjs";

export function bindQuizEntrance() {
	requestAnimationFrame(() =>
		requestAnimationFrame(() => world.classList.add("settled")),
	);
	if (!frozen && !dialogAt) {
		world.classList.add("entering");
		const partClouds = () =>
			requestAnimationFrame(() => world.classList.add("parted"));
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
