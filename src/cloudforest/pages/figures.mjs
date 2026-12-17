// Keep the answer clock in the same form as its screen-reader label.
import {
	formatClockFigure,
	SECONDS_PER_MINUTE as MINUTE,
} from "../../shared/controls/clock-figure.mjs";

import { T, fillMark } from "./locales.mjs";

export function renderClockReading(
	seconds,
	{ className = "", field, setting } = {},
) {
	const key = "timer.reading";
	const source = setting ? { setting } : field ? { field } : seconds;
	return `<span${className ? ` class="${className}"` : ""} data-label="${key}" ${fillMark({ clock: { clock: source } })}>${T(key, { clock: formatClockFigure(seconds) })}</span>`;
}

export { MINUTE };

export { tableClock } from "../shared/table-clock.mjs";
