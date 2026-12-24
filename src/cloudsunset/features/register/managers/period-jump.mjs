// A period tile moves the sun to the period's last day, within the dial.
import {
	bindPeriodJump,
	readPeriodJumps,
} from "../adapters/period-controls.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { paintPeriodFacts, paintPeriodJump } from "../views/selected-day.mjs";
import { showCurrentDayAnnouncement, showRegisterDay } from "./day-display.mjs";

export const bindPeriodJumps = () => {
	const { calculateDayIndex, span } = readRegister();
	for (const button of readPeriodJumps()) {
		paintPeriodFacts(button);
		bindPeriodJump(button, (day) => {
			const to = Math.min(span, calculateDayIndex(day));
			showRegisterDay(to);
			showCurrentDayAnnouncement(to);
		});
		paintPeriodJump(button);
	}
};
