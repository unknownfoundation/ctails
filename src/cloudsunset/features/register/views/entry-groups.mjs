// The groups of the list: each group's head (its drawing, its plate, what its state means), its sub-groups (the
// quarters ahead, the years of what has ended, the years since no new customers, the versions ahead and those that
// ended, by year), and at the head of the versions AWS's full schedules.

import {
	NO_VERSIONS_AHEAD_GROUP,
	PRODUCT_ID,
	REGISTER_FILE,
	UNDATED_VERSIONS_GROUP,
	VERSION_PERIOD_AHEAD,
} from "../../../consts/register-vocabulary.mjs";
import {
	ENTRY_GROUP_CLASS,
	ENTRY_GROUP_WHEN_CLASS,
	NO_TIME_ATTRIBUTE,
} from "../consts/register-selectors.mjs";

const STRONG = ' class="plate-strong"';

// a sub-group with nothing under it at the day shown stands in the page, out of sight, for the moved day to fill
const EMPTY = ` ${NO_TIME_ATTRIBUTE}`;

// A group's head is a plate in the group's own quiet tone, with its words; its drawing plays its state once when it
// comes into view and ends on its still form.
const renderSectionHead = ({
	renderLabelledWord,
	sectionId,
	titleKey,
	meaningKey,
	art,
	extra = "",
}) => {
	const title = renderLabelledWord(titleKey, { attrs: ' class="plate-words"' });
	const meaning = renderLabelledWord(meaningKey, {
		tag: "p",
		attrs: ' class="section-meaning"',
	});
	return (
		`<header class="section-head">${art}` +
		`<h2 class="group-plate is-quiet" id="${sectionId}-title">${title}</h2>${meaning}${extra}</header>`
	);
};

// Schedule links keep the order of the generated list.
const renderSchedules = (
	schedules,
	{ renderNamedSource, renderLabelledWord },
) => {
	if (!schedules.length) return "";
	const items = schedules
		.map(({ id, address, name }) => {
			const fieldReference = `${PRODUCT_ID}/${REGISTER_FILE}#schedules[id=${id}].name`;
			return `<li>${renderNamedSource({ address, name, ref: fieldReference })}</li>`;
		})
		.join("");
	return `<div class="section-lists">${renderLabelledWord("schedules.intro", { tag: "p" })}<ul>${items}</ul></div>`;
};

// Include every period from buildAheadGroups so the dial can reveal an initially empty group.
const renderQuarters = (groups, rows, renderLabelledWord) => {
	const parts = [];
	for (const { id, last, urgency, label, entries, count, empty } of groups) {
		const strong = renderLabelledWord("group.ends", { attrs: STRONG });
		parts.push(
			`<section class="${ENTRY_GROUP_CLASS}" id="${id}" data-last="${last}" data-soon="${urgency}"${empty ? EMPTY : ""}>` +
				`<h3 class="group-plate" id="${id}-title"><span class="group-count plate-count" data-count="rows">${count}</span> ` +
				`<span class="plate-words">${strong} <span class="${ENTRY_GROUP_WHEN_CLASS}">${label}</span></span></h3>` +
				`${rows(entries)}</section>`,
		);
	}
	return parts.join("");
};

// Each ended year folds to one line so the register stays short with its entries closed.
const renderEndedYear = ({
	group: { id, year, entries, count, empty },
	rows,
	words: { renderLabelledWord, renderYearTime },
	versions = false,
}) => {
	const attributes = versions
		? ` data-year="${year}"${empty ? EMPTY : ""}`
		: "";
	return (
		`<section class="${ENTRY_GROUP_CLASS}${versions ? " is-past" : ""}" id="${id}"${attributes}>` +
		`<h3 class="visually-hidden" aria-labelledby="${id}-title"></h3><details class="year">` +
		`<summary class="group-plate is-night"><span class="year-label" id="${id}-title"><span class="group-count plate-count" data-count="rows">${count}</span> ` +
		`<span class="plate-words">${renderLabelledWord("group.ended", { attrs: STRONG })} ${renderYearTime(year)}</span></span>` +
		'<span class="group-knob" aria-hidden="true"></span></summary>' +
		`${rows(entries)}</details></section>`
	);
};

const renderYears = (groups, rows, words) => {
	return groups
		.map((group) => renderEndedYear({ group, rows, words }))
		.join("");
};

// No new customers, by the year the change took effect; the entries without that day stand last, in one sub-group
// that says so.
const renderSince = (groups, rows, { renderLabelledWord, renderYearTime }) => {
	const parts = [];
	for (const { id: yearGroupId, year, entries, count } of groups) {
		const words = year
			? `${renderLabelledWord("group.since", { attrs: STRONG })} ${renderYearTime(year)}`
			: renderLabelledWord("group.sinceUnknown", { attrs: STRONG });
		parts.push(
			`<section class="${ENTRY_GROUP_CLASS}" id="${yearGroupId}">` +
				`<h3 class="group-plate is-quiet" id="${yearGroupId}-title"><span class="group-count plate-count" data-count="rows">${count}</span> ` +
				`<span class="plate-words">${words}</span></h3>${rows(entries)}</section>`,
		);
	}
	return parts.join("");
};

// Version deadlines: every version the data holds. Those still ahead first, soonest first, under one plate of their
// months in the tone of the soonest; or, with none ahead, Next to go's own line in their place. Then those already
// past, newest first, a night plate a year, as Shut down draws them; every year a version ends in stands in the page,
// out of sight while it holds none, for the moved day to fill.
const renderVersions = ({ ahead, ended, undated }, rows, words) => {
	const { renderLabelledWord } = words;
	const { entries, count, empty, range, urgency } = ahead;
	const strong = renderLabelledWord("group.ends", { attrs: STRONG });
	let out =
		`<section class="${ENTRY_GROUP_CLASS}" id="${VERSION_PERIOD_AHEAD}" data-soon="${urgency}"${empty ? EMPTY : ""}>` +
		`<h3 class="group-plate" id="${VERSION_PERIOD_AHEAD}-title"><span class="group-count plate-count" data-count="rows">${count}</span> ` +
		`<span class="plate-words">${strong} <span class="${ENTRY_GROUP_WHEN_CLASS}">${range}</span></span></h3>${rows(entries)}</section>`;
	out +=
		`<section class="${ENTRY_GROUP_CLASS}" id="${NO_VERSIONS_AHEAD_GROUP}"${empty ? "" : EMPTY}>` +
		`<p class="group-plate is-quiet" id="${NO_VERSIONS_AHEAD_GROUP}-title">${renderLabelledWord("next.none", { attrs: ' class="plate-words"' })}</p></section>`;
	for (const group of ended) {
		out += renderEndedYear({ group, rows, words, versions: true });
	}
	if (!undated.empty) {
		out +=
			`<section class="${ENTRY_GROUP_CLASS}" id="${UNDATED_VERSIONS_GROUP}">` +
			`<h3 class="group-plate is-quiet" id="${UNDATED_VERSIONS_GROUP}-title"><span class="group-count plate-count" data-count="rows">${undated.count}</span> ` +
			`${renderLabelledWord("group.noEndDate", { attrs: ' class="plate-words"' })}</h3>${rows(undated.entries)}</section>`;
	}
	return out;
};

export {
	renderQuarters,
	renderSchedules,
	renderSectionHead,
	renderSince,
	renderVersions,
	renderYears,
};
