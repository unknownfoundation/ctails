// The family owns shared word keys, so product locales may extend a namespace without redefining its words.
import { resolveWordForm } from "../words/format-word.mjs";
import {
	buildSourceFileReader,
	RECORD_SCHEMA_SUFFIX,
	ROOT,
} from "./source-files.mjs";
import { basename, extname, join } from "node:path";
import { readSiteRegistry } from "./places.mjs";
import { isRecord } from "../is-record.mjs";
import { formatHtmlText } from "../markup/escape.mjs";
import { isSourceRecordFile, readSourceRecord } from "./source-record.mjs";

const index = /^\d+$/;

const NOTE = "_";

const ONE = "one";

export const LOCALE_FOLDER = "locales";

const familyByRoot = new Map();

const isWord = (value) =>
	typeof value === "string" || (isRecord(value) && ONE in value);

const findLocaleValue = (tree, key) => {
	let value = tree;

	for (const part of key.split(".")) {
		if (Array.isArray(value) && index.test(part) && Number(part) < value.length)
			value = value[Number(part)];
		else if (isRecord(value) && Object.hasOwn(value, part)) value = value[part];
		else return;
	}

	return isWord(value) ? value : undefined;
};

const renderSlotSourceAttribute = (sources) => {
	return Object.keys(sources).length
		? ` data-label-fill="${formatHtmlText(JSON.stringify(sources))}"`
		: "";
};

// Physical file names do not change the namespaces persisted by browser and page words.
export const resolveLocaleNamespace = (
	file,
	aliases = readSiteRegistry().LOCALE_NAMESPACE_ALIASES,
) => {
	const stem = file.slice(0, -extname(file).length);

	const alias = Object.entries(aliases).find(([suffix]) =>
		stem.endsWith(suffix),
	);

	return alias?.[1] ?? basename(stem);
};

const readLocaleTree = (
	folder,
	root,
	{ readSources = buildSourceFileReader, aliases } = {},
) => {
	const sources = readSources(root);
	return Object.fromEntries(
		sources
			.list(folder)
			.filter(
				(file) =>
					isSourceRecordFile(file) && !file.endsWith(RECORD_SCHEMA_SUFFIX),
			)
			.map((file) => [
				resolveLocaleNamespace(file, aliases),
				readSourceRecord(sources.read(file, "utf8")),
			]),
	);
};

const buildWordReader = (
	ownFolder,
	root = ROOT,
	{ readRegistry = readSiteRegistry, ...inputs } = {},
) => {
	const productWords = readLocaleTree(ownFolder, root, inputs);
	const sharedWords = readLocaleTree(
		join(readRegistry(root).FAMILY_FOLDER, LOCALE_FOLDER),
		root,
		inputs,
	);
	const usedWordKeys = new Set();
	const findWord = (key) =>
		findLocaleValue(productWords, key) ?? findLocaleValue(sharedWords, key);
	const listOwnWordKeys = () => {
		const ownWordKeys = [];
		const listWordLeaves = (prefix, tree) => {
			for (const [key, value] of Object.entries(tree)) {
				if (key.startsWith(NOTE)) continue;
				if (isWord(value)) ownWordKeys.push([prefix + key, value]);
				else if (isRecord(value)) listWordLeaves(`${prefix + key}.`, value);
			}
		};

		listWordLeaves("", productWords);

		return ownWordKeys;
	};

	return {
		productWords,
		sharedWords,
		aboutWords: sharedWords.about,
		used: usedWordKeys,
		findWord,
		renderSlotSourceAttribute,
		ownWords: listOwnWordKeys,
	};
};

const readFamilyWord = (key, root = ROOT) => {
	if (!familyByRoot.has(root)) {
		const registry = readSiteRegistry(root);
		familyByRoot.set(
			root,
			readLocaleTree(join(registry.FAMILY_FOLDER, LOCALE_FOLDER), root, {
				aliases: registry.LOCALE_NAMESPACE_ALIASES,
			}),
		);
	}
	const word = findLocaleValue(familyByRoot.get(root), key);

	return word === undefined ? undefined : resolveWordForm(word);
};

export { buildWordReader, readFamilyWord };
