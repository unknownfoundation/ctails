// The family owns shared word keys, so product locales may extend a namespace without redefining its words.
import { buildSourceFileReader } from "./source-files.mjs";
import { basename, extname, join } from "node:path";
import {
	FAMILY_SOURCE_PATH,
	readLocaleNamespaceAliases,
	readSiteRegistry,
} from "./places.mjs";
import { ROOT } from "./source-files.mjs";
import { isRecord } from "./is-record.mjs";
import { formatHtmlText } from "../markup/escape.mjs";
import { isSourceRecordFile, readSourceRecord } from "./source-record.mjs";

const index = /^\d+$/;
const NOTE = "_";
const ONE = "one";
const MANY = "many";
const LOCALE_FOLDER = "locales";

// Physical file names do not change the namespaces persisted by browser and page words.
export const resolveLocaleNamespace = (
	file,
	aliases = readLocaleNamespaceAliases(),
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
			.filter(isSourceRecordFile)
			.map((file) => [
				resolveLocaleNamespace(file, aliases),
				readSourceRecord(sources.read(file, "utf8")),
			]),
	);
};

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

const resolveWordForm = (word, count, which) => {
	if (typeof word === "string") return word;
	if (
		which === MANY ||
		(which === undefined && count !== undefined && Number(count) !== 1)
	)
		return word[MANY] || word[ONE];

	return word[ONE];
};

const renderSlotSourceAttribute = (sources) => {
	return Object.keys(sources).length
		? ` data-label-fill="${formatHtmlText(JSON.stringify(sources))}"`
		: "";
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
		OWN: productWords,
		SHARED: sharedWords,
		aboutWords: sharedWords.about,
		used: usedWordKeys,
		findWord,
		renderSlotSourceAttribute,
		ownWords: listOwnWordKeys,
	};
};

let family;
const readFamilyWordTreeValue = (key) => {
	family ??= readLocaleTree(join(FAMILY_SOURCE_PATH, LOCALE_FOLDER));

	return findLocaleValue(family, key);
};
const readFamilyWord = (
	key,
	root,
	{ readRegistry = readSiteRegistry, ...inputs } = {},
) => {
	const word =
		root === undefined
			? readFamilyWordTreeValue(key)
			: findLocaleValue(
					readLocaleTree(
						join(readRegistry(root).FAMILY_FOLDER, LOCALE_FOLDER),
						root,
						inputs,
					),
					key,
				);

	return word === undefined ? undefined : resolveWordForm(word);
};

export { buildWordReader, resolveWordForm, readFamilyWord };
