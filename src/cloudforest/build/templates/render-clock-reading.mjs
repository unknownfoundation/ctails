// Keep the answer clock in the same form as its screen-reader label.
import { formatClockFigure } from "../../../shared/controls/clock-figure.mjs";

import { renderFillMark, renderWord } from "../content/locales.mjs";

export const renderClockReading = (seconds, { className = "", setting }) => {
	const key = "timer.reading";

	return `<span${className ? ` class="${className}"` : ""} data-label="${key}" ${renderFillMark({ clock: { clock: { setting } } })}>${renderWord(key, { clock: formatClockFigure(seconds) })}</span>`;
};
