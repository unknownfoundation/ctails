// The date the visitor moves. While the day is held only the sky, the date and the counts answer; the list re-sorts
// once, on release. A drag (the pointer down and moved) keeps the sun to the hand (the stylesheet's .is-held); a
// press without a move is a jump to that day, which the sun travels slowly; a press on the sun while it travels
// takes it where it is. Back goes back to the day of the check.
import {
	input,
	root,
	backButton,
	checkedIndex,
	tellDay,
} from "../../../adapters/register-page.mjs";
import { show, moveTo } from "./day-display.mjs";
import { settleList } from "./settle-register.mjs";

const DRAG_MIN_PX = 3;

// a pointer moved further than this while down is a drag
let isFrameScheduled = false;

let downX = null;

const letGo = () => {
	downX = null;
	root.classList.remove("is-held");
};

export function bindDateDial() {
	input.addEventListener("input", () => {
		if (isFrameScheduled) return;
		isFrameScheduled = true;
		requestAnimationFrame(() => {
			isFrameScheduled = false;
			show(Number(input.value));
		});
	});
	input.addEventListener("change", () => settleList(Number(input.value)));
	input.addEventListener("pointerdown", (e) => {
		downX = e.clientX;
	});
	input.addEventListener("pointermove", (e) => {
		if (downX !== null && Math.abs(e.clientX - downX) > DRAG_MIN_PX)
			root.classList.add("is-held");
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		input.addEventListener(type, letGo);
	backButton.addEventListener("click", () => {
		moveTo(checkedIndex);
		input.focus();
		tellDay(checkedIndex);
	});
}
