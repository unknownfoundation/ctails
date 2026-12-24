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
import {
	showRegisterDay,
	show,
	paintCurrentDayAnnouncement,
} from "./day-display.mjs";
import { showRegisterGroups } from "./settle-register.mjs";

// a pointer moved further than this while down is a drag
const DRAG_MIN_PIXELS = 3;

let isFrameScheduled = false;

let downX = null;

const onDialRelease = () => {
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
	onDial("change", () => showRegisterGroups(readDialDay()));
	onDial("pointerdown", (event) => {
		downX = event.clientX;
	});
	onDial("pointermove", (event) => {
		if (downX !== null && Math.abs(event.clientX - downX) > DRAG_MIN_PIXELS)
			paintDialHeld(root, true);
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		onDial(type, onDialRelease);
	onBack(() => {
		showRegisterDay(checkedIndex);
		focusDial();
		paintCurrentDayAnnouncement(checkedIndex);
	});
}
