// Keep the answer clock in the same form as its screen-reader label.
import { formatClockFigure } from "../../../shared/controls/clock-figure.mjs";

import { renderWord, renderFillMark } from "../content/locales.mjs";

export function renderClockReading(
	seconds,
	{ className = "", field, setting } = {},
) {
	const key = "timer.reading";
	let source;
	if (setting) {
		source = { setting };
	} else {
		if (field) {
			source = { field };
		} else {
			source = seconds;
		}
	}
	return `<span${className ? ` class="${className}"` : ""} data-label="${key}" ${renderFillMark({ clock: { clock: source } })}>${renderWord(key, { clock: formatClockFigure(seconds) })}</span>`;
}
