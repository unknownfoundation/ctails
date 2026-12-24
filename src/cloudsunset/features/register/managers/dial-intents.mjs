// The date the visitor moves. While the day is held only the sky, the date and the counts answer; the list re-sorts
// once, on release. A drag (the pointer down and moved) keeps the sun to the hand (the stylesheet's .is-held); a
// press without a move is a jump to that day, which the sun travels slowly; a press on the sun while it travels
// takes it where it is. Back goes back to the day of the check.

import { scheduleFrame } from "../../../adapters/animation-frame.mjs";
import {
	bindDialBack,
	bindDialInput,
	focusDial,
	readDialDay,
	readRegister,
	readRegisterBrowser,
} from "../adapters/register-page.mjs";
import { DRAG_MIN_PX } from "../config/dial-pointer.mjs";
import { paintDialHeld } from "../views/dial-state.mjs";
import {
	showCurrentDayAnnouncement,
	showDayProjection,
	showRegisterDay,
} from "./day-display.mjs";
import { showRegisterGroups } from "./settle-register.mjs";

let isFrameScheduled = false;

let downX = null;

const onDialRelease = () => {
	downX = null;
	paintDialHeld(readRegister().root, false);
};

export const bindDateDial = () => {
	const { checkedDayIndex, root } = readRegister();
	const browser = readRegisterBrowser();
	bindDialInput("input", () => {
		if (isFrameScheduled) return;
		isFrameScheduled = true;
		scheduleFrame(() => {
			isFrameScheduled = false;
			showDayProjection(readDialDay());
		}, browser);
	});
	bindDialInput("change", () => showRegisterGroups(readDialDay()));
	bindDialInput("pointerdown", (event) => {
		downX = event.clientX;
	});
	bindDialInput("pointermove", (event) => {
		if (downX !== null && Math.abs(event.clientX - downX) > DRAG_MIN_PX)
			paintDialHeld(root, true);
	});
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		bindDialInput(type, onDialRelease);
	bindDialBack(() => {
		showRegisterDay(checkedDayIndex);
		focusDial();
		showCurrentDayAnnouncement(checkedDayIndex);
	});
};
