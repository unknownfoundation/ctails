// The date the visitor moves. While the day is held only the sky, the date and the counts answer; the list re-sorts
// once, on release. A drag (the pointer down and moved) keeps the sun to the hand (the stylesheet's .is-held); a
// press without a move is a jump to that day, which the sun travels slowly; a press on the sun while it travels
// takes it where it is. Back goes back to the day of the check.

import { scheduleFrame } from "../../../adapters/animation-frame.mjs";
import {
	focusDial,
	onBack,
	onDial,
	readDialDay,
	readRegister,
	readRegisterBrowser,
} from "../adapters/register-page.mjs";
import { paintDialHeld } from "../views/dial-state.mjs";
import { moveTo, show, tellDay } from "./day-display.mjs";
import { settleList } from "./settle-register.mjs";

// a pointer moved further than this while down is a drag
const DRAG_MIN_PX = 3;

let isFrameScheduled = false;

let downX = null;

const letGo = () => {
	downX = null;
	paintDialHeld(readRegister().root, false);
};

export function bindDateDial() {
	const { checkedIndex, root } = readRegister();
	const browser = readRegisterBrowser();
	isFrameScheduled = false;
	downX = null;
	onDial("input", () => {
		if (isFrameScheduled) return;
		isFrameScheduled = true;
		scheduleFrame(() => {
			isFrameScheduled = false;
			show(readDialDay());
		}, browser);
	});
	onDial("change", () => settleList(readDialDay()));
	onDial("pointerdown", (e) => {
		downX = e.clientX;
	});
	onDial("pointermove", (e) => {
		if (downX !== null && Math.abs(e.clientX - downX) > DRAG_MIN_PX)
			paintDialHeld(root, true);
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		onDial(type, letGo);
	onBack(() => {
		moveTo(checkedIndex);
		focusDial();
		tellDay(checkedIndex);
	});
}
