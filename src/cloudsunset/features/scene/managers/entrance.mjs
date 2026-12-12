// The entrance plays once (the sun sinks to its place; the stylesheet's motion); after it, a press may play it again.
// ?walk=YYYY-MM moves the day there after the entrance: the one played sequence, to watch the sun travel between
// two days.
import { dayOf } from "../../register/managers/address.mjs";
import {
	params,
	PARAM,
	SUN_DISC,
	root,
} from "../../../adapters/register-page.mjs";
import { moveTo } from "../../register/managers/day-display.mjs";

let requestedDayIndex;

let disc;

const entered = () => {
	root.classList.add("is-entered");
	if (requestedDayIndex !== null) moveTo(requestedDayIndex);
};

export function bindEntrance() {
	requestedDayIndex = dayOf(params.get(PARAM.walk));
	disc = document.querySelector(SUN_DISC);
	if (getComputedStyle(disc).animationName === "none") entered();
	else disc.addEventListener("animationend", entered, { once: true });
}
