// Prose diagnostics exclude registered names and published addresses.
import { MENTIONS } from "./settings.mjs";

const PATH_SEPARATOR = /[\\/]/;
const FILE_EXTENSION_SUFFIX = /\.[a-z][\w-]*$/i;

const MONTH =
	// biome-ignore lint/security/noSecrets: Pattern for English month names.
	"Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
const CALENDAR_DATE = new RegExp(
	`\\b(?:\\d{4}[-/]\\d{2}[-/]\\d{2}|(?:${MONTH})[.]? (?:\\d{1,2},? )?\\d{4}|\\d{1,2} (?:${MONTH})[.]? \\d{4})\\b`,
	"i",
);
const OPEN_TASK = /\b(?:TODO|FIXME)\b/;
const BUG_REPORT = /\b(?:known|open|unfixed) bugs?\b|\bbug(?: report)?:/i;
const PROJECT_HISTORY =
	/\b(?:(?:project|site|build|tool|script|code|stylesheet|check|test|module|bundle) (?:has been|was) (?:rewritten|refactored|renamed|removed|introduced|added|fixed|moved|replaced)|(?:has been|was) (?:rewritten|refactored)|previously|formerly|no longer|for now|used to (?:be|have|run|read|write)|(?:we|the (?:project|site|build|tool)) will)\b/i;
const REVIEW_IDENTIFIER =
	/\b(?:(?:NEW|REVIEW|FINDING|ISSUE)-\d+|R\d+|(?:[A-C]|M|P|Q)\d+[a-z]?)\b/;
const DOTTED_IDENTIFIER = /\b[A-Z]{2,5}\.\d{2,4}\b/;
const COMMAND_USAGE = /^\s*\/\/\s*Usage:/i;
const COMMIT_HISTORY =
	/\b(?:mend|(?:in|since|before|after) (?:commit|revision))\s*\(?[a-f0-9]{7,40}\b/i;
const CAMPAIGN_REFERENCE =
	/\b(?:PLAN\.md|campaigns[/\\]|launches[/\\]|(?:block|step|phase)\s+[A-Z]+[-]?\d+[a-z]?)\b/;
const SITE_SOURCE_REFERENCE =
	/\b(?:scripts\/)?(?:features|engine|adapters|config|build|styles|consts)\/[\w./-]+\.(?:mjs|css|html)\b/g;
const CHECKLIST_LABELS = new Set([
	"RULE",
	"SCOPE",
	"EARN",
	"FILE",
	"ASSERT",
	"TWIN",
	"DOUBLE",
	"DETERMINISM",
	"HONEST",
	"RUN",
]);
const COMMENT_MARKERS = /^\s*(?:\/\/|\/\*|\*|<!--|#)\s*|\s*(?:\*\/|-->)\s*$/g;
const LABEL_SEPARATOR = /[\s,]+/;
export const COMMENT_LINK =
	/\b(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|www\.)[^\s<>"'`]+|\[[^\]\n]+\]\([^\n)]+\)|\[[^\]\n]+\]:[^\S\n]*\S+/gi;
const PATH_PARTS = /[\w.*-]+(?:[\\/][\w.*-]*)+/g;
const FILE_NAME =
	/(?:\b[\w-][\w.-]*\.(?:m?js|cjs|py|css|html|svg|jsonc?|ya?ml|toml|md|txt|png|woff2?)\b|\B\.gitignore\b)/i;
const PLACEHOLDER = /<[\w .|+-]+>/g;

export const hasRepositoryPath = (text, rootFolders) => {
	const prose = text
		.replace(COMMENT_LINK, "")
		.replace(PLACEHOLDER, "")
		.replace(/^\s*\/[*/]|\*\/\s*$/g, "");

	if (FILE_NAME.test(prose)) return true;
	for (const [path] of prose.matchAll(PATH_PARTS)) {
		const parts = path.split(PATH_SEPARATOR);
		if (
			parts[0] === "." ||
			parts[0] === ".." ||
			rootFolders.has(parts[0]) ||
			parts.at(-1) === "" ||
			FILE_EXTENSION_SUFFIX.test(parts.at(-1) ?? "")
		)
			return true;
	}

	return false;
};

const ABSOLUTE =
	/(?:^|[\s([{`'":=<])(?:file:\/\/\/|\/(?!\/)(?:[\w.-]+\/|[\w.-]+\.[\w-]+\b)|[a-z]:[\\/][^\s]|\\\\[^\s\\]+[\\/]|~[\w.-]*[\\/]|\$(?:HOME|\{HOME\})[\\/]|[%]USERPROFILE[%][\\/])/i;
// Scratch subfolders belong to one checkout.
const WORKING_FOLDER =
	/(?<![\w.\\-])\.tmp\b(?!(?:\/scratch)?\/?(?:$|[\s`'")\]}>]|\\[nrt]|[.,;:!?](?=$|\s)))/;
const AI =
	/\b(AI|assistants?|agents?|LLMs?|Claude|Codex|Gemini|GPT|Copilot)\b/i;
// Published state identifiers need to stay distinguishable from prose.
const CODE_ID =
	/`(?:[#?]?[a-z0-9]+(?:-[a-z0-9]+)+|(?:cloud[a-z]+)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*\/index\.html(?:[#?][a-z0-9=&-]+)?)`/g;
const STATE_QUERY =
	/`\?[a-z][a-z0-9-]*=[a-z0-9,-]+(?:&[a-z][a-z0-9-]*=[a-z0-9,-]+)*`/g;
const PROJECTS = new RegExp(
	"\\b(?:" +
		[
			["render", "iq"].join(""),
			["service", "decoder"].join("-"),
			["service", "sunsets"].join("-"),
			["cloud", "family"].join(""),
			["ctails", "pipeline"].join("-"),
			["aws", "exams"].join("-"),
		].join("|") +
		// biome-ignore lint/security/noSecrets: Pattern fragment for word boundaries.
		")\\b|(?<![\\w-])" +
		["pipe", "line"].join("") +
		"(?![\\w-])",
	"i",
);
const { quotedTextLength: QUOTED_TEXT_LENGTH } = MENTIONS;

export const containsNamedMention = (name) =>
	AI.test(name) || PROJECTS.test(name);

export const hasAbsolutePath = (text) => ABSOLUTE.test(text);

export const readCommentHistoryFindings = (comment, location, hasSiteFile) => {
	const findings = [];
	const quote = comment.trim().slice(0, QUOTED_TEXT_LENGTH);
	const labels = comment
		.replace(COMMENT_MARKERS, "")
		.trim()
		.split(LABEL_SEPARATOR);
	if (labels.every((label) => CHECKLIST_LABELS.has(label)))
		findings.push(`${location}: checklist labels in a comment: ${quote}`);
	if (
		REVIEW_IDENTIFIER.test(comment) ||
		(!COMMAND_USAGE.test(comment) && DOTTED_IDENTIFIER.test(comment))
	)
		findings.push(`${location}: a review or campaign identifier: ${quote}`);
	if (COMMIT_HISTORY.test(comment))
		findings.push(
			`${location}: a commit reference in comment history: ${quote}`,
		);
	if (CAMPAIGN_REFERENCE.test(comment))
		findings.push(`${location}: a campaign or plan reference: ${quote}`);
	if (hasSiteFile)
		for (const [path] of comment.matchAll(SITE_SOURCE_REFERENCE))
			if (!hasSiteFile(path))
				findings.push(`${location}: a stale site source reference: ${path}`);
	return findings;
};

export const readProseFindings = (text, location, awsNames) => {
	const findings = [];
	const words = awsNames.reduce(
		(proseText, name) => proseText.split(name).join(""),
		text.replace(/User-Agent/g, ""),
	);
	const prose = words.replace(CODE_ID, "").replace(STATE_QUERY, "");

	for (const [pattern, reason, source] of [
		[ABSOLUTE, "an absolute path or home path", text],
		[WORKING_FOLDER, "a working folder", text],
		[
			CALENDAR_DATE,
			"a calendar date",
			text.replace(STATE_QUERY, "").replace(/https?:\/\/[^\s`<>]+/g, ""),
		],
		[OPEN_TASK, "an open task marker", words],
		[BUG_REPORT, "a bug report", words],
		[PROJECT_HISTORY, "time-relative wording", words],
		[AI, "a mention of AI", prose],
		[PROJECTS, "another project by name", words],
	]) {
		if (pattern.test(source))
			findings.push(
				`${location}: ${reason}: ${source.trim().slice(0, QUOTED_TEXT_LENGTH)}`,
			);
	}
	return findings;
};

export const readWorkingFolderFindings = (location, text, prose) =>
	WORKING_FOLDER.test(text) && !WORKING_FOLDER.test(prose)
		? [
				`${location}: a working folder: ${text.trim().slice(0, QUOTED_TEXT_LENGTH)}`,
			]
		: [];
