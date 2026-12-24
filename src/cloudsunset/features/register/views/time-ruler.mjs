// The line's scale: a tick a quarter, the years named, the window's two ends named, each a <time>.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

// an end of the window: its month, in a <time> that carries the scale's class
const end = (month, cls, renderMonthYear) => {
	return `<time class="ruler-end ${cls}" datetime="${formatHtmlText(month)}">${renderMonthYear(month)}</time>`;
};

function renderTimeRuler({ startMonth, endMonth, ticks }, renderMonthYear) {
	const marks = [];
	for (const { year, position } of ticks) {
		const label =
			year !== null
				? `<time class="tick-label" datetime="${year}">${year}</time>`
				: "";
		marks.push(
			`<li class="tick${year !== null ? " is-year" : ""}" style="--t:${position}">${label}</li>`,
		);
	}
	return (
		`<div class="ruler" aria-hidden="true">${end(startMonth, "is-start", renderMonthYear)}` +
		`<ol class="ticks">${marks.join("")}</ol>` +
		`${end(endMonth, "is-end", renderMonthYear)}</div>`
	);
}

export { renderTimeRuler };
