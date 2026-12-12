// The register data and words the browser reads.
import { webSearchDatedEntryWords } from "../../../scripts/build/web-search-words.mjs";
import { ENTRY_IDS_BY_ANCHOR } from "./read-register.mjs";
import { MONTH_NAMES } from "../features/register/views/date-text.mjs";
import { WINDOW_SPAN_DAYS, WINDOW_START } from "./register-model.mjs";
import { compareOrdered } from "../engine/calendar.mjs";
import { WEB_SEARCH_ENABLED } from "../../shared/views/sources/web-search-config.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import { readRawWord } from "./locales.mjs";

// the words the script writes, keyed as it reads them: its name, the key, the form
const SCRIPT_WORDS = [
	["ends", "row.ends", "one"],
	["ended", "status.ended", "one"],
	["periodEnds", "group.ends", "one"],
	["periodEnded", "group.ended", "one"],
	["inOneDay", "days.left", "one"],
	["inDays", "days.left", "many"],
	["goneBy", "group.goneBy", "one"],
	["foundOne", "search.found", "one"],
	["foundMany", "search.found", "many"],
	["none", "search.none", "one"],
	["asOf", "announce.asOf", "one"],
	["day", "date.day", "one"],
	["monthYear", "date.monthYear", "one"],
	["range", "date.range", "one"],
];
// the script's words are written as JSON in ASCII alone: a quote, a backslash and the five controls with a letter by
// their letter, every other control and every character past ASCII as \uXXXX (lowercase, four digits, a code unit
// each)
const ESCAPES = {
	'"': '\\"',
	"\\": "\\\\",
	"\n": "\\n",
	"\r": "\\r",
	"\t": "\\t",
	"\b": "\\b",
	"\f": "\\f",
};
const ESCAPED = /["\\\u0000-\u001f<\u0080-￿]/g;
const HEX = 16,
	HEX_DIGITS = 4;

// a string as the script's JSON writes it
const jsonString = (s) =>
	'"' +
	s.replace(
		ESCAPED,
		(ch) =>
			ESCAPES[ch] ??
			"\\u" + ch.charCodeAt(0).toString(HEX).padStart(HEX_DIGITS, "0"),
	) +
	'"';

// the script's JSON: a space after each comma and colon, every character past ASCII escaped
function scriptJson(value) {
	if (value === null) return "null";
	if (typeof value === "string") return jsonString(value);
	if (typeof value === "number" || typeof value === "boolean")
		return String(value);
	if (Array.isArray(value)) return "[" + value.map(scriptJson).join(", ") + "]";
	return (
		"{" +
		Object.entries(value)
			.map(([k, v]) => `${jsonString(k)}: ${scriptJson(v)}`)
			.join(", ") +
		"}"
	);
}

// What the script reads: the window, the day of the check (the page opens at it), the settings it shares with the
// build, every end date, the quarters, and its words.
export function serializeRegisterPayload(checkedOn, standing) {
	const words = {
		start: WINDOW_START,
		span: WINDOW_SPAN_DAYS,
		checkedOn,
		months: [...MONTH_NAMES],
		near: SITE_CONFIG.nearDays,
		mid: SITE_CONFIG.midDays,
		next: SITE_CONFIG.nextToGoCount,
		nightShare: SITE_CONFIG.nightShare,
		ends_all: [...standing.datedEnds].sort(compareOrdered),
		groups: standing.groups.map((g) => ({
			id: g.id,
			first: g.first,
			last: g.last,
		})),
		keys: {
			ends: "row.ends",
			ended: "status.ended",
			periodEnds: "group.ends",
			periodEnded: "group.ended",
		},
		anchors: { ...ENTRY_IDS_BY_ANCHOR },
	};
	for (const [name, key, form] of SCRIPT_WORDS)
		words[name] = readRawWord(key, form);
	if (WEB_SEARCH_ENABLED) {
		words.webSearch = Object.fromEntries(
			webSearchDatedEntryWords().map((key) => [key, readRawWord(key)]),
		);
	}
	return scriptJson(words);
}
