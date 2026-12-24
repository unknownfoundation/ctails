// Finds family locale words that no product or family source file reads.
// Usage: [--root=<folder>]
import { join } from "node:path";
import {
	isSourceRecordFile,
	readSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { resolveLocaleNamespace } from "../../../src/shared/build/words.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { isLocaleWord } from "../locales/is-locale-word.mjs";
import { readWordReferences } from "./read-word-references.mjs";

const RULE = "family-words";
const SOURCE_EXTENSION = /\.(?:m?js|html|json)$/;
const listKeys = (record, prefix) =>
	Object.entries(record).flatMap(([name, value]) => {
		if (name.startsWith("_")) return [];
		const key = `${prefix}.${name}`;
		if (isLocaleWord(value)) return [key];
		if (value && typeof value === "object" && !Array.isArray(value))
			return listKeys(value, key);
		return [];
	});

export const runFamilyWords = (context) => {
	const { root, listCheckFiles, readFileText, resolveRelativePath } = context;
	const family = join(
		root,
		REPOSITORY_LAYOUT.familyFolder,
		REPOSITORY_LAYOUT.localeFolder,
	);
	const catalogues = listCheckFiles(family, isSourceRecordFile).map((file) => ({
		file,
		namespace: resolveLocaleNamespace(file),
		record: readSourceRecord(readFileText(file)),
	}));
	const isReader = (name, file) =>
		SOURCE_EXTENSION.test(name) &&
		!name.endsWith(".test.mjs") &&
		!file.startsWith(`${family}/`) &&
		!file.includes("/fixtures/");
	const readers = [
		join(root, REPOSITORY_LAYOUT.sourceFolder),
		join(root, REPOSITORY_LAYOUT.toolFolder, "build"),
	].flatMap((folder) => listCheckFiles(folder, isReader));
	const isRead = readWordReferences(
		readers.map((file) => [resolveRelativePath(file), readFileText(file)]),
		catalogues,
	);
	const words = catalogues.flatMap(({ file, namespace, record }) =>
		listKeys(record, namespace).map((key) => ({ file, key })),
	);
	const findings = words
		.filter(({ key }) => !isRead(key))
		.map(
			({ file, key }) =>
				`${resolveRelativePath(file)}: ${key} has no reader; remove this family word or use it`,
		);
	return context.buildCheckReport(RULE, findings, [
		[words.length, "family words", "no family locale supplies words"],
		[readers.length, "source readers", "no source readers were found"],
	]);
};

if (import.meta.main)
	process.exitCode = writeOutputReport(
		runFamilyWords(buildCheckContext(process.argv.slice(2), CHECK_CONTEXT)),
	);
