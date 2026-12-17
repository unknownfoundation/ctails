// The tiles: what has already ended by the day, and what ends in each period ahead; five tiles of one width, each its
// count and its words on two fixed lines.
import { SOON_STEPS } from "../../../engine/urgency.mjs";
import { formatDayMonthYear, renderRewritableDay } from "./date-text.mjs";
import { renderLabelledWord } from "../../../pages/locales.mjs";

// the key of the word of each step of how soon an end is
const SOON_WORDS = Object.freeze({
	near: "soon.near",
	mid: "soon.mid",
	far: "soon.far",
});

// The tile of what is gone is not a control and has no arrow: its count, then already gone and the day the page
// shows, which follows the moved day (data-now). A press on a period's tile moves the sun to that period's last day
// (a button; the script does it). Each count names what it counts.
function renderTiles(periods, gone, checkedOn) {
	const goneDay = renderLabelledWord("tile.by", {
		attrs: ' class="cell-when"',
		fill: { date: renderRewritableDay(checkedOn) },
		sources: { date: { day: checkedOn } },
	});
	const goneWord = `<span class="cell-word">${renderLabelledWord("tile.gone")} ${goneDay}</span>`;
	const cells = [
		`<li class="cell is-gone"><div class="cell-facts"><span class="cell-n" data-count="gone">${gone}</span>` +
			` ${goneWord}</div></li>`,
	];
	for (const g of periods) {
		const inner = `<span class="cell-n" data-count="ending">${g.count}</span> <span class="cell-word">${renderLabelledWord("group.ends", { attrs: ' class="cell-in"' })} <span class="cell-when">${g.label}</span></span>`;
		const action = renderLabelledWord("tile.moveTo", {
			attrs: ' class="visually-hidden"',
			fill: { date: formatDayMonthYear(g.last) },
			sources: { date: { day: g.last } },
		});
		cells.push(
			`<li class="cell" data-group="${g.id}" data-soon="${g.urgency}">` +
				`<div class="cell-facts">${inner}</div><button type="button" class="action-button cell-press" data-to="${g.last}" hidden><span><span class="cell-facts">${action}</span></span></button></li>`,
		);
	}
	return '<ol class="ends-bar">' + cells.join("") + "</ol>";
}

// the key to the scale of how soon: each step's colour beside its word, so the colour of a row, a tile and a plate is
// read without being guessed
function renderSoonKey() {
	const steps = SOON_STEPS.map((step) => {
		if (!Object.hasOwn(SOON_WORDS, step))
			throw new Error(`the key has no word for the step ${step}`);
		return `<li data-soon="${step}">${renderLabelledWord(SOON_WORDS[step])}</li>`;
	}).join("");
	return `<ul class="soon-key">${steps}</ul>`;
}

export { renderSoonKey, renderTiles };
