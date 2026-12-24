// A period tile moves the sun to the period's last day, within the dial.
import {
	onPeriodJump,
	readPeriodJumps,
} from "../adapters/register-controls.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { placePeriodFacts, showPeriodJump } from "../views/dial-state.mjs";
import { moveTo, tellDay } from "./day-display.mjs";

export function bindPeriodJumps() {
	const { indexOf, span } = readRegister();
	for (const button of readPeriodJumps()) {
		placePeriodFacts(button);
		onPeriodJump(button, (day) => {
			const to = Math.min(span, indexOf(day));
			moveTo(to);
			tellDay(to);
		});
		showPeriodJump(button);
	}
}
