// A retirement's status on the day shown and the group that holds that status.
import {
	DAY_ANNOUNCED,
	DAY_CLOSED,
	DAY_END,
	DAY_FIELD,
	DAY_RENAMED,
	FIELD_ENDS,
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_RENAMED,
	GROUP_UNDATED,
	KIND_RENAME,
} from "../../../consts/register-vocabulary.mjs";

const ENDED = "ended",
	ENDING = "ending";
const GROUP_OF = Object.freeze({
	[ENDING]: GROUP_AHEAD,
	[ENDED]: GROUP_GONE,
	"closed-to-new": GROUP_UNDATED,
	announced: GROUP_UNDATED,
});

const dateKeys = {
	[DAY_RENAMED]: "row.renamed",
	[DAY_CLOSED]: "row.since",
	[DAY_ANNOUNCED]: "row.announced",
};

function resolveGroupOfStatus(state) {
	if (!Object.hasOwn(GROUP_OF, state))
		throw new Error(`Retirement status ${state} has no group on the page`);
	return GROUP_OF[state];
}

export function resolveStatusOnDay(retirement, day) {
	const ends = retirement[FIELD_ENDS];
	if (ends === null) return retirement.status;
	return resolveDatedStatus(ends, day);
}

function resolveDatedStatus(end, day) {
	return end <= day ? ENDED : ENDING;
}

export function resolveDatedEntryGroup(end, day) {
	return resolveGroupOfStatus(resolveDatedStatus(end, day));
}

export function resolveEntryGroup(registerEntry, day) {
	if (registerEntry.kind === KIND_RENAME) return GROUP_RENAMED;
	return resolveGroupOfStatus(resolveStatusOnDay(registerEntry.record, day));
}

// the day a row shows, and what kind of day it is: a retirement's key day as the register gives it, a rename's day
export function resolveKeyDay(registerEntry) {
	if (registerEntry.kind === KIND_RENAME) {
		const { day, kind } = registerEntry.keyDay;
		return [day, kind];
	}
	const { id, record } = registerEntry;
	const kind = record.key_day_kind;
	// The row shows key_day under the word of its kind and the card hides the field of that kind, so the two must name one day.
	const dayField = DAY_FIELD[kind];
	if (
		record.key_day !== null &&
		Object.hasOwn(record, dayField) &&
		record[dayField] !== record.key_day
	)
		throw new Error(
			`${id}: key_day ${record.key_day} is not the ${kind} day ${record[dayField]}`,
		);
	// Day arithmetic and the date word follow the end day, so a row that has one shows it.
	if (record[FIELD_ENDS] && kind !== DAY_END)
		throw new Error(`${id}: has an end day but shows its ${kind} day`);
	return [record.key_day, kind];
}

// the key of the words before a row's date
export function resolveDateWordKey(kind, state) {
	if (kind === DAY_END)
		return state === GROUP_GONE ? "status.ended" : "row.ends";
	const key = dateKeys[kind];
	if (key === undefined)
		throw new Error(`a row's day is of the kind ${kind}, which has no word`);
	return key;
}
