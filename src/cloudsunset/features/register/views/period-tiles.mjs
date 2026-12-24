// The tiles: what has already ended by the day, and what ends in each period ahead; tiles of one width, each its
// count and its words on two fixed lines.
import { TILE_BY_WORD } from "../consts/register-selectors.mjs";
import { URGENCY_STEPS } from "../engine/urgency.mjs";

// the key of the word of each step of how soon an end is
const SOON_WORDS = Object.freeze({
	near: "soon.near",
	mid: "soon.mid",
	far: "soon.far",
});

// The tile of what is gone is not a control and has no arrow: its count, then already gone and the day the page
// shows, which follows the moved day (data-now). A press on a period's tile moves the sun to that period's last day
// (a button; the script does it). Each count names what it counts.
const renderTiles = ({
	periods,
	columnCount,
	gone,
	checkedOn,
	words: { renderDayMonthYear, renderRewritableDay, renderLabelledWord },
}) => {
	const goneDay = renderLabelledWord(TILE_BY_WORD, {
		attrs: ' class="cell-when"',
		fill: { date: renderRewritableDay(checkedOn) },
		sources: { date: { day: checkedOn } },
	});
	const goneWord = `<span class="cell-word">${renderLabelledWord("tile.gone")} ${goneDay}</span>`;
	const cells = [
		`<li class="cell is-gone"><div class="cell-facts"><span class="cell-count" data-count="gone">${gone}</span>` +
			` ${goneWord}</div></li>`,
	];
	for (const group of periods) {
		const inner = `<span class="cell-count" data-count="ending">${group.count}</span> <span class="cell-word">${renderLabelledWord("group.ends", { attrs: ' class="cell-in"' })} <span class="cell-when">${group.label}</span></span>`;
		const action = renderLabelledWord("tile.moveTo", {
			attrs: ' class="visually-hidden"',
			fill: { date: renderDayMonthYear(group.last) },
			sources: { date: { day: group.last } },
		});
		cells.push(
			`<li class="cell" data-group="${group.id}" data-soon="${group.urgency}">` +
				`<div class="cell-facts">${inner}</div><button type="button" class="action-button cell-press" data-to="${group.last}" hidden><span><span class="cell-facts">${action}</span></span></button></li>`,
		);
	}
	return `<ol class="ends-bar" style="--period-tile-columns:${columnCount}">${cells.join("")}</ol>`;
};

// the key to the scale of how soon: each step's colour beside its word, so the colour of a row, a tile and a plate is
// read without being guessed
const renderSoonKey = (renderLabelledWord) => {
	const steps = URGENCY_STEPS.map((step) => {
		if (!Object.hasOwn(SOON_WORDS, step))
			throw new Error(`the key has no word for the step ${step}`);
		return `<li data-soon="${step}">${renderLabelledWord(SOON_WORDS[step])}</li>`;
	}).join("");
	return `<ul class="soon-key">${steps}</ul>`;
};

export { renderSoonKey, renderTiles };
