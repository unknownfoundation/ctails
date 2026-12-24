// A retirement's status on the day shown and the group that holds that status.
import {
	DATE_KIND_WORDS,
	DATE_WORD_KEYS,
	DAY_END,
	DAY_FIELD,
	FIELD_ENDS,
	KIND_RENAME,
	SECTION_END_DATE_SET,
	SECTION_NO_NEW_CUSTOMERS,
	SECTION_RENAMED,
	SECTION_SHUT_DOWN,
} from "../../../consts/register-vocabulary.mjs";

const ENDED = "ended",
	ENDING = "ending";

const GROUP_OF = Object.freeze({
	[ENDING]: SECTION_END_DATE_SET,
	[ENDED]: SECTION_SHUT_DOWN,
	"closed-to-new": SECTION_NO_NEW_CUSTOMERS,
	announced: SECTION_NO_NEW_CUSTOMERS,
});

const resolveGroupOfStatus = (state) => {
	if (!Object.hasOwn(GROUP_OF, state))
		throw new Error(`Retirement status ${state} has no group on the page`);
	return GROUP_OF[state];
};

const resolveDatedStatus = (end, day) => {
	return end <= day ? ENDED : ENDING;
};

export const resolveStatusOnDay = (retirement, day) => {
	const ends = retirement[FIELD_ENDS];
	if (ends === null) return retirement.status;
	return resolveDatedStatus(ends, day);
};

export const resolveDatedEntryGroup = (end, day) => {
	return resolveGroupOfStatus(resolveDatedStatus(end, day));
};

export const resolveEntryGroup = (registerEntry, day) => {
	if (registerEntry.kind === KIND_RENAME) return SECTION_RENAMED;
	return resolveGroupOfStatus(resolveStatusOnDay(registerEntry.record, day));
};

// the day a row shows, and what kind of day it is: a retirement's key day as the register gives it, a rename's day
export const resolveKeyDay = (registerEntry) => {
	if (registerEntry.kind === KIND_RENAME) {
		const { day, kind } = registerEntry.keyDay;
		return [day, kind];
	}
	const { record } = registerEntry;
	const kind = record.key_day_kind;
	// The row shows key_day under the word of its kind and the card hides the field of that kind, so the two must name one day.
	const dayField = DAY_FIELD[kind];
	if (
		record.key_day !== null &&
		Object.hasOwn(record, dayField) &&
		record[dayField] !== record.key_day
	)
		return null;
	// Day arithmetic and the date word follow the end day, so a row that has one shows it.
	if (record[FIELD_ENDS] && kind !== DAY_END) return null;
	return [record.key_day, kind];
};

// the key of the words before a row's date
export const resolveDateWordKey = (kind, state) => {
	if (kind === DAY_END)
		return state === SECTION_SHUT_DOWN
			? DATE_WORD_KEYS.ended
			: DATE_WORD_KEYS.ends;
	const key = DATE_KIND_WORDS[kind];
	if (key === undefined)
		throw new Error(`a row's day is of the kind ${kind}, which has no word`);
	return key;
};
