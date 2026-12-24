// The register data and words the browser reads.
import { listWebSearchDatedEntryWords } from "../../shared/build/web-search-words.mjs";
import { WEB_SEARCH_ENABLED } from "../../shared/sources/web-search-config.mjs";
import { compareOrdered } from "../engine/calendar.mjs";
import { monthNames } from "./date-text.mjs";
import { readRawWord } from "./locales.mjs";
import { siteConfig } from "./page-settings.mjs";
import { entryIdsByAnchor } from "./read-register.mjs";
import { windowSpanDays, windowStart } from "./register-model.mjs";

// the words the script writes, keyed as it reads them: its name, the key, the form
const dateWordKeys = {
	ends: "row.ends",
	ended: "status.ended",
	periodEnds: "group.ends",
	periodEnded: "group.ended",
};
const scriptWords = [
	...Object.entries(dateWordKeys).map(([name, key]) => [name, key, "one"]),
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
const escapes = {
	'"': '\\"',
	"\\": "\\\\",
	"\n": "\\n",
	"\r": "\\r",
	"\t": "\\t",
	"\b": "\\b",
	"\f": "\\f",
};
const escaped = /["\\\u0000-\u001f<\u0080-￿]/g;
const HEXADECIMAL = 16,
	HEXADECIMAL_DIGITS = 4;

// a string as the script's JSON writes it
const formatJsonString = (value) =>
	'"' +
	value.replace(
		escaped,
		(character) =>
			escapes[character] ??
			"\\u" +
				character
					.charCodeAt(0)
					.toString(HEXADECIMAL)
					.padStart(HEXADECIMAL_DIGITS, "0"),
	) +
	'"';

// the script's JSON: a space after each comma and colon, every character past ASCII escaped
function formatScriptJson(value) {
	if (value === null) return "null";
	if (typeof value === "string") return formatJsonString(value);
	if (typeof value === "number" || typeof value === "boolean")
		return String(value);
	if (Array.isArray(value))
		return "[" + value.map(formatScriptJson).join(", ") + "]";
	return (
		"{" +
		Object.entries(value)
			.map(
				([key, value]) =>
					`${formatJsonString(key)}: ${formatScriptJson(value)}`,
			)
			.join(", ") +
		"}"
	);
}

// What the script reads: the window, the day of the check (the page opens at it), the settings it shares with the
// build, every end date, the quarters, and its words.
export function formatRegisterPayload(checkedOn, standing) {
	const words = {
		start: windowStart,
		span: windowSpanDays,
		checkedOn,
		months: [...monthNames],
		near: siteConfig.nearDays,
		mid: siteConfig.midDays,
		next: siteConfig.nextToGoCount,
		nightShare: siteConfig.nightShare,
		ends_all: [...standing.datedEnds].sort(compareOrdered),
		groups: standing.groups.map((group) => ({
			id: group.id,
			first: group.first,
			last: group.last,
		})),
		keys: dateWordKeys,
		anchors: { ...entryIdsByAnchor },
	};
	for (const [name, key, form] of scriptWords)
		words[name] = readRawWord(key, form);
	if (WEB_SEARCH_ENABLED) {
		words.webSearch = Object.fromEntries(
			listWebSearchDatedEntryWords().map((key) => [key, readRawWord(key)]),
		);
	}
	return formatScriptJson(words);
}
