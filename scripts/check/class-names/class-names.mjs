// Class names communicate the role of the styled element through full words.
// Usage: [<site>] [--root=<folder>]
import { join } from "node:path";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	readMarkupClassNames,
	readSelectorClassNames,
} from "../../shared/syntax/read-class-names.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";
import { CLASS_NAME_SETTINGS } from "./settings.mjs";

const RULE = "class-names";
const CLASS_NAME = /^[a-z]+(?:-[a-z]+)*$/;
const SOURCE_KIND = /\.(?:css|html|svg|m?js)$/;

const readClassOccurrences = (files, { readFileText, resolveRelativePath }) => {
	const occurrences = [];
	const words = new Set();
	const unprovable = [];

	for (const file of files) {
		const path = resolveRelativePath(file);
		const source = readFileText(file);
		const names = file.endsWith(".css")
			? readSelectorClassNames(source)
			: readMarkupClassNames(source, path);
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
			const parts = CLASS_NAME.test(name) ? name.split("-") : [];
			for (const word of parts) words.add(word);
			occurrences.push({ path, name, line, parts });
		}
	}
	return { occurrences, words, unprovable };
};

const readAcceptedWords = async (words, trace, root) => {
	const { spellingConfig, wordDictionaries, clippings, letters } =
		CLASS_NAME_SETTINGS;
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
			if (word.length > 1 || letters.has(word)) accepted.add(word);
		}
	}
	return accepted;
};

const readClassObservations = (occurrences, accepted) => {
	const observations = [];
	for (const { path, name, line, parts } of occurrences) {
		const missing = parts.filter((word) => !accepted.has(word));
		if (parts.length && !missing.length) continue;

		const reason = parts.length
			? `spell out ${missing.join(", ")}`
			: "use lower-case words joined by hyphens";

		observations.push({
			path,
			subject: name,
			message: `${path}:${line}: class ${name}; ${reason}`,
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
		[occurrences.length, "distinct class names by file"],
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
