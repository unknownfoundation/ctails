// Style names communicate the role of the styled element through full words: classes, custom properties, ids and data attributes.
// Usage: [<site>] [--root=<folder>]
import { join } from "node:path";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	TEMPLATE_HOLE,
	readMarkupClassNames,
	readSelectorClassNames,
} from "../../shared/syntax/read-class-names.mjs";
import {
	HOOK_KIND,
	readHookNames,
} from "../../shared/syntax/read-hook-names.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";
import { CLASS_NAME_SETTINGS } from "./settings.mjs";

const RULE = "class-names";
const CLASS_KIND = "class";
const CLASS_NAME = /^[a-z]+(?:-[a-z]+)*$/;
const HOOK_PART = /^(?:[a-z]+|[0-9]+)$/;
const FRAGMENT_SEPARATOR = "";
const WORD = /^[a-z]+$/;
const HOOK_MARKER = Object.freeze({
	[HOOK_KIND.customProperty]: "--",
	[HOOK_KIND.dataAttribute]: "data-",
});
const LEADING_WORD = new RegExp(`^([a-z]+)${TEMPLATE_HOLE}`);
const SOURCE_KIND = /\.(?:css|html|svg|m?js)$/;

// A part next to a placeholder is a fragment of a word, so only the whole parts are judged;
// the letters before a placeholder are a whole word that an ordinal follows (`item${index}`).
// An id may join a card address to a section with a double hyphen, the form of the page fragments readers keep.
const isFragmentPart = (part, kind) =>
	part.includes(TEMPLATE_HOLE) ||
	(kind === HOOK_KIND.id && part === FRAGMENT_SEPARATOR);

const readHookParts = ({ kind, name }) => {
	const parts = name.slice(HOOK_MARKER[kind]?.length ?? 0).split("-");
	if (parts.at(-1) === "") parts.pop();
	const whole = parts.filter((part) => !isFragmentPart(part, kind));
	const isFormed = whole.every((part) => HOOK_PART.test(part));

	const leading = parts.flatMap((part) => LEADING_WORD.exec(part)?.[1] ?? []);

	return {
		isFormed,
		parts: isFormed
			? [...whole.filter((part) => WORD.test(part)), ...leading]
			: [],
	};
};

const isStyleHook = ({ constant, name }) =>
	!(
		CLASS_NAME_SETTINGS.identifierConstantsKept.has(constant) ||
		CLASS_NAME_SETTINGS.toolOptions.has(name)
	);

const listStyleHooks = (source, path) =>
	path.startsWith(CLASS_NAME_SETTINGS.iconArtwork)
		? []
		: [...readHookNames(source, path)].filter(isStyleHook);

const readFileOccurrences = (file, { readFileText, resolveRelativePath }) => {
	const path = resolveRelativePath(file);
	const source = readFileText(file);
	const names = file.endsWith(".css")
		? readSelectorClassNames(source)
		: readMarkupClassNames(source, path);
	const occurrences = [];
	const unprovable = [];
	const seen = new Set();

	for (const { name, line, reason } of names) {
		if (reason) {
			unprovable.push(
				`${RULE}: ${path}:${line}: unprovable class name; ${reason}`,
			);
			continue;
		}
		if (seen.has(name)) continue;
		seen.add(name);
		const isFormed = CLASS_NAME.test(name);
		const parts = isFormed ? name.split("-") : [];
		occurrences.push({ path, kind: CLASS_KIND, name, line, parts, isFormed });
	}
	for (const hook of listStyleHooks(source, path)) {
		const key = `${hook.kind} ${hook.name}`;
		if (seen.has(key)) continue;
		seen.add(key);
		occurrences.push({ path, ...hook, ...readHookParts(hook) });
	}
	return { occurrences, unprovable };
};

const readClassOccurrences = (files, context) => {
	const occurrences = [];
	const unprovable = [];

	for (const file of files) {
		const found = readFileOccurrences(file, context);
		occurrences.push(...found.occurrences);
		unprovable.push(...found.unprovable);
	}
	const words = new Set(occurrences.flatMap(({ parts }) => parts));
	return { occurrences, words, unprovable };
};

const readAcceptedWords = async (words, trace, root) => {
	const { spellingConfig, wordDictionaries, clippings } = CLASS_NAME_SETTINGS;
	const accepted = new Set();
	for await (const dictionaries of trace([...words], {
		config: join(root, spellingConfig),
		languageId: "css",
		allowCompoundWords: false,
	})) {
		for (const { word, dictName, found, forbidden, errors } of dictionaries) {
			if (errors?.length)
				throw new Error(`Cannot read spelling dictionary ${dictName}`);
			if (
				!found ||
				forbidden ||
				!wordDictionaries.test(dictName) ||
				clippings.has(word)
			)
				continue;
			if (word.length > 1) accepted.add(word);
		}
	}
	return accepted;
};

const isAcceptedWord = (word, kind, accepted) =>
	accepted.has(word) ||
	(kind !== CLASS_KIND && CLASS_NAME_SETTINGS.axisLetters.has(word));

const readClassObservations = (occurrences, accepted) => {
	const observations = [];
	for (const { path, kind, name, line, parts, isFormed } of occurrences) {
		const missing = parts.filter(
			(word) => !isAcceptedWord(word, kind, accepted),
		);
		if (isFormed && !missing.length) continue;

		const reason = missing.length
			? `spell out ${missing.join(", ")}`
			: kind === CLASS_KIND
				? "use lower-case words joined by hyphens"
				: "use lower-case words and numbers joined by hyphens";

		observations.push({
			path,
			subject: kind === CLASS_KIND ? name : `${kind} ${name}`,
			message: `${path}:${line}: ${kind} ${name.replaceAll(TEMPLATE_HOLE, "…")}; ${reason}`,
		});
	}
	return observations;
};

export const runClassNames = async (context, loadSpelling) => {
	const { root, sourceFolder, selectedProduct, listCheckFiles } = context;
	const files = listCheckFiles(
		join(root, sourceFolder, selectedProduct ?? ""),
		(name) => SOURCE_KIND.test(name),
	);
	const trace = await loadSpelling();
	const { occurrences, words, unprovable } = readClassOccurrences(
		files,
		context,
	);
	const accepted = await readAcceptedWords(words, trace, root);
	const observations = readClassObservations(occurrences, accepted);
	const findings = [];
	checkHeldSourceFindings(RULE, observations, {
		findings,
		baseline: {
			context,
			baselineFile: CHECK_CONTEXT.baselineFile,
		},
	});
	const report = context.buildCheckReport(RULE, findings, [
		[
			files.length,
			"style and markup files",
			"no style or markup files in scope",
		],
		[
			occurrences.filter(({ kind }) => kind === CLASS_KIND).length,
			"distinct class names by file",
		],
		[
			occurrences.filter(({ kind }) => kind !== CLASS_KIND).length,
			"distinct custom properties, ids, data attributes and name prefixes by file",
		],
		[
			unprovable.length,
			`unprovable class ${unprovable.length === 1 ? "value" : "values"}`,
			undefined,
			"listed",
		],
	]);
	return {
		...report,
		lines: [...unprovable, ...report.lines],
	};
};

const readSpelling = async () => {
	// CSpell's published declarations fail strict compilation. Resolve its pinned spelling API at execution.
	const spelling = await import(import.meta.resolve("cspell"));
	if (typeof spelling.trace !== "function")
		throw new Error("CSpell must provide the spelling dictionary reader");
	return spelling.trace;
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(
		await runClassNames(context, readSpelling),
	);
}
