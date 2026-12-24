// A period tile moves the sun to the period's last day, within the dial.
import {
	onPeriodJump,
	readPeriodJumps,
} from "../adapters/register-controls.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { paintPeriodFacts, showPeriodJump } from "../views/dial-state.mjs";
import {
	showRegisterDay,
	paintCurrentDayAnnouncement,
} from "./day-display.mjs";

export function bindPeriodJumps() {
	const { calculateDayIndex, span } = readRegister();
	for (const button of readPeriodJumps()) {
		paintPeriodFacts(button);
		onPeriodJump(button, (day) => {
			const to = Math.min(span, calculateDayIndex(day));
			showRegisterDay(to);
			paintCurrentDayAnnouncement(to);
		});
		showPeriodJump(button);
	}
}
