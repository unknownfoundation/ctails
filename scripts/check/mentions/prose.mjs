// Event order in a build or a game still needs words such as "later" and "pending".
const MONTH =
	"Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
export const CALENDAR_DATE = new RegExp(
	`\\b(?:\\d{4}[-/]\\d{2}[-/]\\d{2}|(?:${MONTH})[.]? (?:\\d{1,2},? )?\\d{4}|\\d{1,2} (?:${MONTH})[.]? \\d{4})\\b`,
	"i",
);
export const OPEN_TASK = /\b(?:TODO|FIXME)\b/;
export const BUG_REPORT =
	/\b(?:known|open|unfixed) bugs?\b|\bbug(?: report)?:/i;
export const PROJECT_HISTORY =
	/\b(?:(?:project|site|build|tool|script|code|stylesheet|check|test|module|bundle) (?:has been|was) (?:rewritten|refactored|renamed|removed|introduced|added|fixed|moved|replaced)|(?:has been|was) (?:rewritten|refactored)|previously|formerly|no longer|for now|used to (?:be|have|run|read|write)|(?:we|the (?:project|site|build|tool)) will)\b/i;
