// A shared record, locale or setting owns its literal value, so extra copies in product code need review.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	LEFTOVER_DIAGNOSTIC_LENGTH,
	LEFTOVER_MINIMUM_LENGTH,
	QUOTED_MARKUP_TEXT,
	SHOWN_MARKUP_TEXT,
} from "./settings.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import {
	parseHtml,
	listMarkupNodes as walkMarkup,
} from "../../../src/shared/build/html.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
	isNamedConstant,
	isNamedLiteralTable,
} from "../../shared/syntax/read-program.mjs";

const LINE_BREAK = /[\r\n]/;
const JAVASCRIPT_OR_HTML_EXTENSION = /\.(m?js|html)$/;
const FOREST_LAYOUT_RECORD =
	/^src\/cloudforest\/config\/table-layout\/([^/]+)\.mjs$/;

const TYPE_NAMES = new Set([
	"object",
	"string",
	"number",
	"boolean",
	"function",
	"undefined",
	"symbol",
	"bigint",
]);

const writeLiteralTableValues = (node, excluded) => {
	if (node?.type === "ArrayExpression")
		for (const element of node.elements)
			writeLiteralTableValues(element, excluded);
	else if (node?.type === "ObjectExpression")
		for (const property of node.properties) {
			if (property.type !== "Property" || property.computed) continue;
			excluded.add(property.key);
			writeLiteralTableValues(property.value, excluded);
		}
	else if (node && readString(node) !== undefined) excluded.add(node);
};

const readScriptLiterals = (source, path) => {
	const excludedRanges = new Set();
	const phrases = [];
	const program = parseScript(source, path);

	for (const { node, parent } of readScriptNodes(program)) {
		if (
			node.type === "VariableDeclarator" &&
			isNamedConstant(node.id) &&
			node.init
		) {
			for (const { node: member } of readScriptNodes(node.init))
				excludedRanges.add(member);
		} else if (isNamedLiteralTable(node, parent))
			writeLiteralTableValues(node.init, excludedRanges);
		const phrase = readString(node);
		if (phrase !== undefined && !excludedRanges.has(node)) {
			phrases.push(phrase);
		}
	}

	return phrases;
};

const readMarkupLiterals = (source) => {
	const text = source.replace(/<!--[\s\S]*?-->/g, "");
	const quotedValues = [];

	for (const node of walkMarkup(parseHtml(text))) {
		if (node.type === "text") {
			for (const [, value] of text
				.slice(node.start, node.end)
				.matchAll(QUOTED_MARKUP_TEXT))
				quotedValues.push(value);
			continue;
		}
		for (const name of Object.keys(node.attributeLocations)) {
			if (name === "class") continue;
			const { start, end } = node.attributeLocations[name];
			const quote = text[start - 1];
			if ((quote !== '"' && quote !== "'") || text[end] !== quote) continue;
			const value = text.slice(start, end);
			if (
				[...value.matchAll(/\\.|./g)].length >= LEFTOVER_MINIMUM_LENGTH &&
				!LINE_BREAK.test(value)
			)
				quotedValues.push(value);
		}
	}

	const shownTexts = [...text.matchAll(SHOWN_MARKUP_TEXT)].map(([, phrase]) =>
		phrase.trim(),
	);

	return [
		...quotedValues.filter((phrase) => !TYPE_NAMES.has(phrase)),
		...shownTexts,
	];
};

const readStrings = (value, acc) => {
	if (typeof value === "string") {
		if (value.length >= LEFTOVER_MINIMUM_LENGTH) acc.add(value);
	} else if (Array.isArray(value))
		for (const member of value) readStrings(member, acc);
	else if (value && typeof value === "object")
		for (const [key, member] of Object.entries(value))
			if (key !== "note" && !key.startsWith("$")) readStrings(member, acc);

	return acc;
};

// The build validates these machine values in the game and screen-class schemas.
const readLayoutCopy = (record, path) => {
	const file = FOREST_LAYOUT_RECORD.exec(path)?.[1];
	if (!file) return record;
	if (file === "table") {
		const { screenClasses = {}, ...settings } = record;
		return {
			...settings,
			screenClasses: Object.values(screenClasses).map(
				({ arrangement: _arrangement, ...values }) => values,
			),
		};
	}
	const { middle: _middle, ...settings } = record;
	return settings;
};

const readHeldTexts = (
	sourceFolder,
	product,
	{ root, hasPath, readFileText, listCheckFiles, resolveRelativePath },
) => {
	const familyLocales = join(
		root,
		REPOSITORY_LAYOUT.familyFolder,
		REPOSITORY_LAYOUT.localeFolder,
	);
	const keyboardPath = resolveSourceRecordPath(
		join(sourceFolder, REPOSITORY_LAYOUT.keyboardRegistry),
		hasPath,
	);
	const heldSharedTexts = new Set();
	const places = [
		join(
			root,
			REPOSITORY_LAYOUT.dataFolder,
			product,
			COMMAND_PATHS.contentFolder,
		),
		join(sourceFolder, REPOSITORY_LAYOUT.localeFolder),
		join(sourceFolder, REPOSITORY_LAYOUT.configurationFolder),
		familyLocales,
	];
	for (const folder of places)
		for (const filePath of listCheckFiles(
			folder,
			(fileName, path) =>
				(fileName.endsWith(".json") || fileName.endsWith(".mjs")) &&
				!fileName.endsWith(SHARED_PATHS.schemaSuffix) &&
				fileName !== REPOSITORY_LAYOUT.keyboardFile &&
				path !== keyboardPath,
		)) {
			const source = readFileText(filePath);
			const record = filePath.endsWith(".mjs")
				? findSourceRecordModule(source)
				: undefined;

			if (filePath.endsWith(".json") || record)
				readStrings(
					readLayoutCopy(
						record ? record.value : readSourceRecord(source),
						resolveRelativePath(filePath),
					),
					heldSharedTexts,
				);
		}
	return heldSharedTexts;
};

const readCopiedLiterals = (sourceFolder, heldSharedTexts, context) => {
	const { readFileText, resolveRelativePath, readProductCodePaths } = context;
	const copiedStrings = [];
	const files = readProductCodePaths(
		sourceFolder,
		(fileName) =>
			fileName !== COMMAND_PATHS.renderPagesModule &&
			JAVASCRIPT_OR_HTML_EXTENSION.test(fileName),
	);
	for (const filePath of files) {
		const source = readFileText(filePath);

		if (filePath.endsWith(".mjs") && findSourceRecordModule(source)) continue;

		const phrases = filePath.endsWith(".html")
			? readMarkupLiterals(source)
			: readScriptLiterals(source, resolveRelativePath(filePath)).filter(
					(phrase) => !TYPE_NAMES.has(phrase),
				);
		const heldTextValues = new Set();
		for (const phrase of phrases) {
			if (!heldSharedTexts.has(phrase) || heldTextValues.has(phrase)) continue;
			heldTextValues.add(phrase);
			copiedStrings.push({
				path: resolveRelativePath(filePath),
				subject: phrase,
				message: `${resolveRelativePath(filePath)}: "${phrase.slice(0, LEFTOVER_DIAGNOSTIC_LENGTH)}" is held in the app's data`,
			});
		}
	}
	return { filesRead: files.length, copiedStrings };
};

export const runLeftovers = (checkContext) => {
	const { root, selectedProducts, buildCheckReport } = checkContext;
	const findings = [];
	const copiedStrings = [];
	let productsRead = 0;
	let filesRead = 0;

	for (const product of selectedProducts) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		const heldSharedTexts = readHeldTexts(sourceFolder, product, checkContext);
		if (!heldSharedTexts.size) continue;
		productsRead++;
		const report = readCopiedLiterals(
			sourceFolder,
			heldSharedTexts,
			checkContext,
		);
		filesRead += report.filesRead;
		copiedStrings.push(...report.copiedStrings);
	}
	checkHeldSourceFindings("leftovers", copiedStrings, {
		findings,
		baseline: {
			context: checkContext,
			baselineFile: CHECK_CONTEXT.baselineFile,
		},
	});
	return buildCheckReport("leftovers", findings, [
		[
			filesRead,
			"source files",
			"no script or template under an app that holds data strings",
		],
		[productsRead, "apps"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runLeftovers(context));
}
