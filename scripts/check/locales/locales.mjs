// Checks locale key references, unread family words, copied words and conflicting definitions.
// Usage: [<site>] [--root=<folder>]
import {
	writeProblemLine,
	writeOutputReport,
} from "../../shared/repository/output-lines.mjs";
import {
	DUPLICATE_WORD_LENGTH,
	QUOTED_TEXT_LENGTH,
	SEPARATE_WORD_GROUPS,
} from "./settings.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { resolveLocaleNamespace } from "../../../src/shared/build/words.mjs";
import { join } from "node:path";
import {
	isSourceRecordFile,
	readSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import {
	parseHtml,
	listMarkupNodes as walkMarkup,
} from "../../../src/shared/build/html.mjs";
import { isLocaleWord } from "./is-locale-word.mjs";
import { readWordReferences } from "./read-word-references.mjs";

const SOURCE_EXTENSION = /\.(?:m?js|html|json)$/;

const JAVASCRIPT_OR_HTML_EXTENSION = /\.(m?js|html)$/;

const KEY_IN_CODE =
	/\b(?:[TL]|renderWord|renderLabelledWord)\(\s*(["'])([a-z]+(?:\.[A-Za-z0-9]+)+)\1(?=(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*)*[,)])|data-label=(["'])([a-z]+(?:\.[A-Za-z0-9]+)+)\3/g;

const LOCAL_WORD_RENDERER =
	/^\s*(?:export\s+)?(?:function|const)\s+render(?:Labelled)?Word\b/m;

const WORD_RENDERER_CALL = /^render(?:Labelled)?Word\(/;

const MARKS = new Set(["data-label", "data-word"]);

const ARIA_MARKS = new Set(["data-label-aria", "data-word-aria"]);

const NAMED_ATTRIBUTES = new Set(["aria-label", "title", "alt"]);

const LETTERS = /[A-Za-z]{2}/;

const PART = /:(first|rest)$/;

// A pointer lets a sheet use its source word without copying the text.
const POINTER = /^"@/;

const readLocaleTree = (folder, { listCheckFiles, readFileText }) =>
	Object.fromEntries(
		listCheckFiles(
			folder,
			(file) => isSourceRecordFile(file) && !file.endsWith(".schema.json"),
		).map((filePath) => [
			resolveLocaleNamespace(filePath),
			readSourceRecord(readFileText(filePath)),
		]),
	);

const find = (tree, key) => {
	let value = tree;

	for (const keyPart of key.split("."))
		value = value === undefined || value === null ? undefined : value[keyPart];

	return isLocaleWord(value) ? value : undefined;
};

const readWords = (tree, prefix = "") => {
	return Object.entries(tree).flatMap(([key, value]) => {
		if (key.startsWith("_")) {
			return [];
		}
		if (isLocaleWord(value)) {
			return [[prefix + key, JSON.stringify(value)]];
		}
		if (value && typeof value === "object" && !Array.isArray(value)) {
			return readWords(value, `${prefix + key}.`);
		}
		return [];
	});
};

const productLocaleFolder = (root, product) =>
	join(
		root,
		REPOSITORY_LAYOUT.sourceFolder,
		product,
		REPOSITORY_LAYOUT.localeFolder,
	);

const checkProductKeyUse = (
	{ root, product, own, shared, hasLocales },
	{ readProductCodePaths, readFileText, resolveRelativePath },
	findings,
) => {
	let keysRead = 0;
	const codePaths = readProductCodePaths(
		join(root, REPOSITORY_LAYOUT.sourceFolder, product),
		(fileName) => JAVASCRIPT_OR_HTML_EXTENSION.test(fileName),
	);
	const hasLocalWordRenderer = codePaths.some(
		(filePath) =>
			filePath.endsWith(".mjs") &&
			LOCAL_WORD_RENDERER.test(readFileText(filePath)),
	);

	for (const filePath of codePaths) {
		for (const match of readFileText(filePath).matchAll(KEY_IN_CODE)) {
			if (!hasLocalWordRenderer && WORD_RENDERER_CALL.test(match[0])) continue;
			const [, , callKey, , labelKey] = match;
			const key = callKey ?? labelKey;
			keysRead++;
			if (!(hasLocales || find(shared, key)))
				findings.push(
					`${resolveRelativePath(filePath)}: cannot check the key "${key}" without the site's locales`,
				);
			else if (!(find(own, key) || find(shared, key)))
				findings.push(
					`${resolveRelativePath(filePath)}: the key "${key}" names no word`,
				);
		}
	}
	return keysRead;
};

const checkProductLocale = (
	product,
	context,
	{ shared, findings, productsByWordAndKey },
) => {
	const { root, hasPath, resolveRelativePath } = context;
	const localeFolder = productLocaleFolder(root, product);
	const hasLocales = hasPath(localeFolder);
	if (!hasLocales)
		findings.push(
			`${resolveRelativePath(localeFolder)}: the site's locales are missing`,
		);
	const own = hasLocales ? readLocaleTree(localeFolder, context) : {};
	for (const [namespace, wordsByKey] of Object.entries(own))
		for (const [key] of readWords(wordsByKey)) {
			if (find(shared, `${namespace}.${key}`))
				findings.push(
					`${resolveRelativePath(join(localeFolder, namespace + (hasPath(join(localeFolder, `${namespace}.mjs`)) ? ".mjs" : ".json")))}: "${namespace}.${key}" redefines the family's word`,
				);
		}
	const keysRead = checkProductKeyUse(
		{ root, product, own, shared, hasLocales },
		context,
		findings,
	);
	for (const [namespace, wordsByKey] of Object.entries(own))
		for (const [key, word] of readWords(wordsByKey)) {
			const id = `${namespace}.${key}=${word}`;
			productsByWordAndKey.set(id, [
				...(productsByWordAndKey.get(id) || []),
				product,
			]);
		}
	return {
		keysRead,
		wordsRead: Object.values(own).reduce(
			(sum, tree) => sum + readWords(tree).length,
			0,
		),
	};
};

const checkLocalizedMarkup = ({ filePath, html, isKnownWordKey }, findings) => {
	for (const node of walkMarkup(parseHtml(html))) {
		if (node.type !== "element") continue;
		const { name: tag, attributes, children } = node;
		const entries = Object.entries(attributes);
		const mark = entries.find(([name, value]) => MARKS.has(name) && value)?.[1];
		const aria = entries.find(
			([name, value]) => ARIA_MARKS.has(name) && value,
		)?.[1];
		const named = entries.find(
			([name, value]) => NAMED_ATTRIBUTES.has(name) && value,
		);
		const body = children[0]?.type === "text" ? children[0].text : "";
		if (LETTERS.test(body) && !mark && tag !== "style" && tag !== "script")
			findings.push(
				`${filePath}: <${tag}> holds "${body.trim().slice(0, QUOTED_TEXT_LENGTH)}" with no key of its word`,
			);
		if (named && !aria)
			findings.push(
				`${filePath}: <${tag}> ${named[0]}="${named[1].slice(0, QUOTED_TEXT_LENGTH)}" with no key of its word`,
			);
		for (const marks of [mark, aria].filter(Boolean))
			for (const key of marks.split(" ")) {
				if (!isKnownWordKey(key.replace(PART, "")))
					findings.push(
						`${filePath}: the key "${key}" names no word of the family's`,
					);
			}
	}
};

// Shared markup needs words that the family or every product can resolve.
const checkSharedMarkup = (
	context,
	{ familyWords, productLocaleTrees },
	findings,
) => {
	const { root, listCheckFiles, readFileText, resolveRelativePath } = context;
	let markupRead = 0;
	const isKnownWordKey = (key) =>
		find(familyWords, key) || productLocaleTrees.every((own) => find(own, key));
	for (const filePath of listCheckFiles(
		join(
			root,
			REPOSITORY_LAYOUT.familyFolder,
			COMMAND_PATHS.familyTemplatesFolder,
		),
		(fileName) => fileName.endsWith(".html"),
	)) {
		markupRead++;
		checkLocalizedMarkup(
			{
				filePath: resolveRelativePath(filePath),
				html: readFileText(filePath),
				isKnownWordKey,
			},
			findings,
		);
	}
	return markupRead;
};

// A shared word belongs to the family unless the keys name different things.
const checkSharedWords = (places, productsByWordAndKey, findings) => {
	const placesByWord = new Map();
	for (const [id, products] of productsByWordAndKey)
		if (products.length > 1)
			findings.push(
				`${id.split("=")[0]}: the same word in ${products.join(", ")}: it lives once, in the family`,
			);

	for (const [place, tree] of places)
		for (const [namespace, wordsByKey] of Object.entries(tree))
			for (const [key, word] of readWords(wordsByKey)) {
				if (POINTER.test(word)) continue;
				placesByWord.set(word, [
					...(placesByWord.get(word) || []),
					`${place}:${namespace}.${key}`,
				]);
			}
	for (const [word, at] of placesByWord) {
		if (new Set(at.map((place) => place.split(":")[0])).size < 2) continue;
		if (
			SEPARATE_WORD_GROUPS.some((group) =>
				at.every((place) => group.keys.includes(place)),
			)
		)
			continue;
		findings.push(
			`the same word ${word.slice(0, DUPLICATE_WORD_LENGTH)} under ${at.join(", ")}: it lives once, in the family`,
		);
	}
};

const checkFamilyWords = (context, { family, catalogues }, findings) => {
	const { root, listCheckFiles, readFileText, resolveRelativePath } = context;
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
		readWords(record).map(([key]) => ({ file, key: `${namespace}.${key}` })),
	);
	const unused = words
		.filter(({ key }) => !isRead(key))
		.map(
			({ file, key }) =>
				`${resolveRelativePath(file)}: ${key} has no reader; remove this family word or use it`,
		);
	findings.push(...unused);
	return { words: words.length, readers: readers.length };
};

export const runLocales = (context) => {
	const {
		root,
		discoveredProducts,
		selectedProducts,
		selectedProduct,
		buildCheckReport,
	} = context;
	if (selectedProduct && !discoveredProducts.includes(selectedProduct))
		return {
			code: 2,
			lines: [],
			problem: `locales: unknown site ${selectedProduct}; choose from ${discoveredProducts.join(", ")}`,
		};
	const familyFolder = join(
		root,
		REPOSITORY_LAYOUT.familyFolder,
		REPOSITORY_LAYOUT.localeFolder,
	);
	const catalogues = context
		.listCheckFiles(familyFolder, isSourceRecordFile)
		.map((file) => ({
			file,
			namespace: resolveLocaleNamespace(file),
			record: readSourceRecord(context.readFileText(file)),
		}));
	const shared = Object.fromEntries(
		catalogues
			.filter(({ file }) => !file.endsWith(".schema.json"))
			.map(({ namespace, record }) => [namespace, record]),
	);
	const findings = [];
	let wordsRead = Object.values(shared).reduce(
		(sum, tree) => sum + readWords(tree).length,
		0,
	);
	let keysRead = 0;
	const productsByWordAndKey = new Map();
	for (const product of selectedProducts) {
		const result = checkProductLocale(product, context, {
			shared,
			findings,
			productsByWordAndKey,
		});
		wordsRead += result.wordsRead;
		keysRead += result.keysRead;
	}
	const family = checkFamilyWords(
		context,
		{ family: familyFolder, catalogues },
		findings,
	);
	let markupRead = 0;
	if (!selectedProduct) {
		const places = [
			["family", shared],
			...selectedProducts.map((product) => [
				product,
				readLocaleTree(productLocaleFolder(root, product), context),
			]),
		];
		checkSharedWords(places, productsByWordAndKey, findings);
		markupRead = checkSharedMarkup(
			context,
			{
				familyWords: shared,
				productLocaleTrees: places.slice(1).map(([, tree]) => tree),
			},
			findings,
		);
	}
	return buildCheckReport("locales", findings, [
		[wordsRead, "words", "no locales file holds a word"],
		[keysRead, "keys named in code"],
		[markupRead, "shared markup files"],
		[family.words, "family words", "no family locale supplies words"],
		[family.readers, "family word readers", "no source readers were found"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	const report = runLocales(context);
	if ("problem" in report) writeProblemLine(report.problem);
	process.exitCode = writeOutputReport(report);
}
