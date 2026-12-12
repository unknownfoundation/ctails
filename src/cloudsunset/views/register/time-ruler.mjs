// The line's scale: a tick a quarter, the years named, the window's two ends named, each a <time>.
import { renderMonthYear } from "./date-text.mjs";
import {
	WINDOW_END,
	WINDOW_START,
	listTimeRulerMarks,
} from "../../build/register-model.mjs";
import { E } from "../../../shared/lib/escape.mjs";

const YEAR_MONTH_LENGTH = 7;
// an end of the window: its month, in a <time> that carries the scale's class
const end = (day, cls) => {
	const month = day.slice(0, YEAR_MONTH_LENGTH);
	return `<time class="ruler-end ${cls}" datetime="${E(month)}">${renderMonthYear(month)}</time>`;
};

function renderTimeRuler() {
	const marks = [];
	for (const { year, position } of listTimeRulerMarks()) {
		const label =
			year !== null
				? `<time class="tick-label" datetime="${year}">${year}</time>`
				: "";
		marks.push(
			`<li class="tick${year !== null ? " is-year" : ""}" style="--t:${position}">${label}</li>`,
		);
	}
	return (
		`<div class="ruler" aria-hidden="true">${end(WINDOW_START, "is-start")}` +
		`<ol class="ticks">${marks.join("")}</ol>` +
		`${end(WINDOW_END, "is-end")}</div>`
	);
}

export { renderTimeRuler };
