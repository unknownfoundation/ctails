// The register data and words the browser reads.
import {
	DAYS_LEFT_WORD,
	DATE_WORD_KEYS,
} from "../../consts/register-vocabulary.mjs";

import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { listWebSearchDatedEntryWords } from "../../../shared/build/web-search-words.mjs";
import { WEB_SEARCH_ENABLED } from "../../../shared/sources/web-search-config.mjs";
import { readMonthNames, readRawWord } from "./locales.mjs";
import { siteConfig } from "./page-settings.mjs";
import { entryIdsByAnchor } from "./read-register.mjs";
import { windowSpanDays, windowStart } from "./register-model.mjs";

// the words the script writes, keyed as it reads them: its name, the key, the form
const scriptWords = [
	["goneBy", "group.goneBy", "one"],
	["none", "search.none", "one"],
	["asOf", "announce.asOf", "one"],
	["day", "date.day", "one"],
	["monthYear", "date.monthYear", "one"],
	["range", "date.range", "one"],
];

// What the script reads: the window, the day of the check (the page opens at it), the settings it shares with the
// build, every end date, the quarters, and its words.
export const formatRegisterPayload = (checkedOn, standing) => {
	const registerPayload = {
		start: windowStart,
		span: windowSpanDays,
		checkedOn,
		months: readMonthNames(),
		nearDays: siteConfig.nearDays,
		middleDays: siteConfig.middleDays,
		next: siteConfig.nextToGoCount,
		nightShare: siteConfig.nightShare,
		groups: standing.groups.map((group) => ({
			id: group.id,
			first: group.first,
			last: group.last,
		})),
		dayLabels: Object.fromEntries(
			Object.values(DATE_WORD_KEYS).map((key) => [
				key,
				readRawWord(key, "one"),
			]),
		),
		daysLeft: {
			one: readRawWord(DAYS_LEFT_WORD, "one"),
			many: readRawWord(DAYS_LEFT_WORD, "many"),
		},
		found: {
			one: readRawWord("search.found", "one"),
			many: readRawWord("search.found", "many"),
		},
		anchors: { ...entryIdsByAnchor },
	};
	for (const [name, key, form] of scriptWords)
		registerPayload[name] = readRawWord(key, form);
	const includesWebSearch = Boolean(WEB_SEARCH_ENABLED);
	if (includesWebSearch) {
		registerPayload.webSearch = Object.fromEntries(
			listWebSearchDatedEntryWords().map((key) => [key, readRawWord(key)]),
		);
	}
	return formatScriptJson(registerPayload);
};
