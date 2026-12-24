// Candidate naming conflicts expose their source names and the documented rule.
import { SETTING_UNITS } from "../../../src/shared/build/schema.mjs";

const TABLE_ROW = /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|(?:\s*([^|]*?)\s*\|)?/;

const STEM_SUFFIX = /(?:\.(?:tokens|schema|motion))?\.[a-z0-9]+$/i;

const WORD_SEPARATOR = /[^a-z]+/;

const SECTION_START = /^## /m;

const UPPER_CASE = /^[A-Z][A-Z0-9_]*$/;

const PLURAL_WORD_LENGTH = 3;

const PREDICATES = ["is", "has", "should"];

const OWNED_WORD_KIND = new Set([
	"file",
	"export",
	"binding",
	"setting",
	"class",
	"custom-property",
	"method",
]);

const BINDING_KINDS = new Set(["binding", "export", "method"]);

const FAMILY_SCALE = "src/shared/tokens/scale.tokens.mjs";

const listWords = (name) =>
	name
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.toLowerCase()
		.split(WORD_SEPARATOR)
		.filter(Boolean);

const normalizeWord = (word) =>
	word.length > PLURAL_WORD_LENGTH && word.endsWith("s")
		? word.slice(0, -1)
		: word;

const readTable = (source) =>
	source.split("\n").flatMap((line) => {
		const match = TABLE_ROW.exec(line);
		return match && !match[1].startsWith("-")
			? [match.slice(1).map((cell = "") => cell.replaceAll("`", ""))]
			: [];
	});

const readSection = (text, heading) =>
	text.split(heading)[1]?.split(SECTION_START)[0] ?? "";

const buildFinding = (row, kind, detail) => ({
	...row,
	kind,
	detail,
});

const readCallableGrammar = (row, verb, rules) => {
	const findings = [];
	const allowed = rules.roleVerbs.get(row.role);
	const isPredicate = PREDICATES.includes(verb);
	const isDomainAction = rules.domainVerbs.has(verb);
	if (
		!(rules.verbs.has(verb) || isDomainAction || isPredicate || verb === "on")
	)
		findings.push(
			buildFinding(
				row,
				"verb-dictionary",
				`named callable starts with ${verb}`,
			),
		);
	if (
		allowed &&
		!(
			allowed.has(verb) ||
			isPredicate ||
			(verb === "on" && allowed.has("handlers")) ||
			(isDomainAction && allowed.has("domain"))
		)
	)
		findings.push(
			buildFinding(row, "role-verb", `verb ${verb} in ${row.role}`),
		);
	return findings;
};

const readWordGrammarFindings = (row, names, rules) => {
	const findings = [];
	for (const word of new Set(names)) {
		if (word.length === 1 && !rules.shortForms.has(word))
			findings.push(buildFinding(row, "abbreviation", `single letter ${word}`));
		if (BINDING_KINDS.has(row.kind) && rules.clippedForms.has(word))
			findings.push(
				buildFinding(
					row,
					"abbreviation",
					`clipped word ${word}; use ${rules.clippedForms.get(word)}`,
				),
			);
		if (
			!(
				rules.grammarWords.has(word) ||
				rules.shortForms.has(normalizeWord(word)) ||
				rules.domainVerbs.has(word) ||
				rules.glossaryWords.has(normalizeWord(word))
			)
		)
			findings.push(buildFinding(row, "unregistered-word", word));
	}
	return findings;
};

const groupNames = (rows, keyOf) => {
	const groups = new Map();
	for (const row of rows) {
		const key = keyOf(row);
		if (key === undefined) continue;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(row);
	}
	return groups;
};

const readCollisions = (rows) =>
	[
		...groupNames(rows, (row) =>
			["file", "export"].includes(row.kind) && row.name !== "default"
				? `${row.kind}:${row.name}`
				: undefined,
		),
	].flatMap(([, matches]) => {
		const paths = [...new Set(matches.map((row) => row.path))];
		if (paths.length < 2) return [];
		return matches.map((row) =>
			buildFinding(
				row,
				"same-name-candidate",
				paths.filter((path) => path !== row.path).join(", "),
			),
		);
	});

const readSynonymCandidates = (term, meanings, byWord) => {
	const registered = byWord.get(normalizeWord(term)) ?? [];
	if (!registered.length) return [];
	const findings =
		meanings.length > 1
			? registered.map((row) =>
					buildFinding(
						row,
						"same-word-candidate",
						meanings.map(({ meaning }) => meaning).join(" | "),
					),
				)
			: [];
	const aliases = meanings.flatMap(({ aliases: spellings }) =>
		spellings
			.split(",")
			.map((part) => part.trim().split(" ")[0])
			.filter(Boolean),
	);
	for (const alias of aliases) {
		for (const row of byWord.get(normalizeWord(alias)) ?? [])
			findings.push(
				buildFinding(
					row,
					"synonym-candidate",
					`${alias} / ${term}; ${registered[0].path}`,
				),
			);
	}
	return findings;
};

const readVocabularyConflicts = (rows, rules) => {
	const byWord = groupNames(
		rows.flatMap((row) =>
			[...new Set(listWords(row.name).map(normalizeWord))].map((word) => ({
				...row,
				word,
			})),
		),
		(row) => row.word,
	);
	const terms = groupNames(
		rules.glossaryRows.map(([term, meaning, aliases]) => ({
			term,
			meaning,
			aliases,
		})),
		(row) => row.term,
	);
	return [...terms].flatMap(([term, meanings]) =>
		readSynonymCandidates(term, meanings, byWord),
	);
};

export const readNameRules = (names, glossary) => {
	const verbs = new Set(
		readTable(readSection(names, "## Generic verbs\n"))
			.map(([verb]) => verb)
			.filter((verb) => verb !== "Verb"),
	);
	const roleVerbs = new Map(
		readTable(readSection(names, "## Verbs by role\n"))
			.filter(([role]) => role !== "Role")
			.map(([role, words]) => [role.toLowerCase(), new Set(listWords(words))]),
	);
	const shortForms = new Set([
		...readTable(readSection(names, "### Allowed short forms\n"))
			.filter(([form]) => form !== "Form")
			.map(([form]) => form),
		...SETTING_UNITS.flatMap(listWords),
	]);
	const clippedForms = new Map(
		readTable(readSection(names, "## Clipped forms\n"))
			.filter(([form]) => form !== "Form" && !shortForms.has(form))
			.map(([form, fullWord]) => [form, fullWord]),
	);
	const glossaryRows = readTable(glossary).filter(
		([term]) => !["Term", "Word", "Verb"].includes(term),
	);
	const glossaryWords = new Set(
		glossaryRows.flatMap(([term]) => listWords(term).map(normalizeWord)),
	);
	const qualifiers = readSection(names, "### Generic qualifiers\n").split(
		"### ",
	)[0];
	const grammarWords = new Set([
		...verbs,
		...PREDICATES,
		...shortForms,
		...listWords(qualifiers),
		"on",
		"config",
		"default",
	]);
	const domainVerbs = new Set([
		...readTable(readSection(glossary, "## Domain action verbs\n"))
			.map(([verb]) => verb)
			.filter((verb) => verb !== "Verb"),
	]);
	return {
		verbs,
		roleVerbs,
		shortForms,
		clippedForms,
		glossaryWords,
		grammarWords,
		domainVerbs,
		glossaryRows,
	};
};

export const readGrammarFindings = (row, rules) => {
	if (
		(row.kind === "custom-property" && rules.scaleProperties?.has(row.name)) ||
		(row.kind === "file" && row.name === "data.js")
	)
		return [];
	const names =
		row.kind === "file"
			? listWords(row.name.replace(STEM_SUFFIX, ""))
			: listWords(row.name);
	const findings =
		row.detail === "callable"
			? readCallableGrammar(row, names[0] ?? row.name, rules)
			: [];
	if (BINDING_KINDS.has(row.kind) && !names.length)
		findings.push(
			buildFinding(row, "abbreviation", `symbol abbreviation ${row.name}`),
		);
	if (
		BINDING_KINDS.has(row.kind) &&
		row.detail !== "frozen" &&
		row.detail !== "class" &&
		row.detail !== "alias" &&
		UPPER_CASE.test(row.name)
	)
		findings.push(
			buildFinding(row, "mutable-uppercase", `non-frozen ${row.detail}`),
		);
	findings.push(...readWordGrammarFindings(row, names, rules));
	return findings;
};

export const readNameFindings = (rows, rules) => {
	const scaleProperties = new Set(
		rows
			.filter(
				(row) => row.path === FAMILY_SCALE && row.kind === "custom-property",
			)
			.map((row) => row.name),
	);
	const owned = rows.filter(
		(row) => OWNED_WORD_KIND.has(row.kind) && !row.path.includes("/assets/"),
	);
	return [
		...owned.flatMap((row) =>
			readGrammarFindings(row, { ...rules, scaleProperties }),
		),
		...readCollisions(owned),
		...readVocabularyConflicts(owned, rules),
	];
};
