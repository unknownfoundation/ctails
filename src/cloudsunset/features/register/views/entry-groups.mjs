// The groups of the list: each group's head (its drawing, its plate, what its state means), its sub-groups (the
// quarters ahead, the years of what has ended, the years since no new customers, the versions ahead and those that
// ended, by year), and at the head of the versions AWS's full schedules.
import { NO_TIME_ATTRIBUTE } from "../consts/register-selectors.mjs";
import {
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_NONE,
	GROUP_VERSIONS_UNDATED,
	PRODUCT_ID,
	REGISTER_FILE,
} from "../../../consts/register-vocabulary.mjs";

const STRONG = ' class="plate-strong"';
// a sub-group with nothing under it at the day shown stands in the page, out of sight, for the moved day to fill
const EMPTY = ` ${NO_TIME_ATTRIBUTE}`;

// A group's head is a plate in the group's own quiet tone, with its words; its drawing plays its state once when it
// comes into view and ends on its still form.
function renderGroupHead(
	renderLabelledWord,
	groupId,
	titleKey,
	meaningKey,
	art,
	extra = "",
) {
	const title = renderLabelledWord(titleKey, { attrs: ' class="plate-words"' });
	const meaning = renderLabelledWord(meaningKey, {
		tag: "p",
		attrs: ' class="sec-meaning"',
	});
	return (
		`<header class="sec-head">${art}` +
		`<h2 class="gplate is-quiet" id="${groupId}-title">${title}</h2>${meaning}${extra}</header>`
	);
}

// Schedule links keep the order of the generated list.
function renderSchedules(schedules, { renderNamedSource, renderLabelledWord }) {
	if (!schedules.length) return "";
	const items = schedules
		.map(({ id, address, name }) => {
			const fieldReference = `${PRODUCT_ID}/${REGISTER_FILE}#schedules[id=${id}].name`;
			return `<li>${renderNamedSource({ address, name, ref: fieldReference })}</li>`;
		})
		.join("");
	return `<div class="sec-lists">${renderLabelledWord("schedules.intro", { tag: "p" })}<ul>${items}</ul></div>`;
}

// Include every period from buildAheadGroups so the dial can reveal an initially empty group.
function renderQuarters(groups, rows, renderLabelledWord) {
	const parts = [];
	for (const { id, last, urgency, label, entries, count, empty } of groups) {
		const strong = renderLabelledWord("group.ends", { attrs: STRONG });
		parts.push(
			`<section class="sub" id="${id}" data-last="${last}" data-soon="${urgency}"${empty ? EMPTY : ""}>` +
				`<h3 class="gplate" id="${id}-t"><span class="sub-n plate-n" data-count="rows">${count}</span> ` +
				`<span class="plate-words">${strong} <span class="sub-when">${label}</span></span></h3>` +
				`${rows(entries)}</section>`,
		);
	}
	return parts.join("");
}

// Each ended year folds to one line so the register stays short with its entries closed.
function renderEndedYear(
	{ id, year, entries, count, empty },
	rows,
	{ renderLabelledWord, renderYearTime },
	versions = false,
) {
	const attributes = versions
		? ` data-year="${year}"${empty ? EMPTY : ""}`
		: "";
	return (
		`<section class="sub${versions ? " is-past" : ""}" id="${id}"${attributes}>` +
		`<h3 class="visually-hidden" aria-labelledby="${id}-t"></h3><details class="year">` +
		`<summary class="gplate is-night"><span class="year-label" id="${id}-t"><span class="sub-n plate-n" data-count="rows">${count}</span> ` +
		`<span class="plate-words">${renderLabelledWord("group.ended", { attrs: STRONG })} ${renderYearTime(year)}</span></span>` +
		'<span class="group-knob" aria-hidden="true"></span></summary>' +
		`${rows(entries)}</details></section>`
	);
}

function renderYears(groups, rows, words) {
	return groups.map((group) => renderEndedYear(group, rows, words)).join("");
}

// No new customers, by the year the change took effect; the entries without that day stand last, in one sub-group
// that says so.
function renderSince(groups, rows, { renderLabelledWord, renderYearTime }) {
	const parts = [];
	for (const { id: subgroupId, year, entries, count } of groups) {
		const words = year
			? `${renderLabelledWord("group.since", { attrs: STRONG })} ${renderYearTime(year)}`
			: renderLabelledWord("group.sinceUnknown", { attrs: STRONG });
		parts.push(
			`<section class="sub" id="${subgroupId}">` +
				`<h3 class="gplate is-quiet" id="${subgroupId}-t"><span class="sub-n plate-n" data-count="rows">${count}</span> ` +
				`<span class="plate-words">${words}</span></h3>${rows(entries)}</section>`,
		);
	}
	return parts.join("");
}

// Version deadlines: every version the data holds. Those still ahead first, soonest first, under one plate of their
// months in the tone of the soonest; or, with none ahead, Next to go's own line in their place. Then those already
// past, newest first, a night plate a year, as Shut down draws them; every year a version ends in stands in the page,
// out of sight while it holds none, for the moved day to fill.
function renderVersions({ ahead, ended, undated }, rows, words) {
	const { renderLabelledWord } = words;
	const { entries, count, empty, range, urgency: tone } = ahead;
	const strong = renderLabelledWord("group.ends", { attrs: STRONG });
	let out =
		`<section class="sub" id="${GROUP_VERSIONS_AHEAD}" data-soon="${tone}"${empty ? EMPTY : ""}>` +
		`<h3 class="gplate" id="${GROUP_VERSIONS_AHEAD}-t"><span class="sub-n plate-n" data-count="rows">${count}</span> ` +
		`<span class="plate-words">${strong} <span class="sub-when">${range}</span></span></h3>${rows(entries)}</section>`;
	out +=
		`<section class="sub" id="${GROUP_VERSIONS_NONE}"${empty ? "" : EMPTY}>` +
		`<p class="gplate is-quiet" id="${GROUP_VERSIONS_NONE}-t">${renderLabelledWord("next.none", { attrs: ' class="plate-words"' })}</p></section>`;
	for (const group of ended) {
		out += renderEndedYear(group, rows, words, true);
	}
	if (!undated.empty) {
		out +=
			`<section class="sub" id="${GROUP_VERSIONS_UNDATED}">` +
			`<h3 class="gplate is-quiet" id="${GROUP_VERSIONS_UNDATED}-t"><span class="sub-n plate-n" data-count="rows">${undated.count}</span> ` +
			`${renderLabelledWord("group.noEndDate", { attrs: ' class="plate-words"' })}</h3>${rows(undated.entries)}</section>`;
	}
	return out;
}

export {
	renderGroupHead,
	renderQuarters,
	renderSchedules,
	renderSince,
	renderVersions,
	renderYears,
};
