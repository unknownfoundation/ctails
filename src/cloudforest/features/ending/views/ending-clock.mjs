// The recap expresses a duration as a clock reading.

import { buildElapsedClock } from "../../../../shared/controls/clock-figure.mjs";

export function formatTableClock(milliseconds) {
	return buildElapsedClock(milliseconds).reading;
}
