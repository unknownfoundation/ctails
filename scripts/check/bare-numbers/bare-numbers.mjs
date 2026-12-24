// Finds raw numbers in scripts, raw lengths, times and colours in styles, and motion timing outside the family scale.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { readMotionTimingFindings } from "./read-motion-timing.mjs";
import { readScreenConditionFindings } from "./read-screen-conditions.mjs";
import { readSettingFindings } from "./read-setting-findings.mjs";
import { TOOL_VALUES } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";
import {
	parseScript,
	isNamedConstant,
	isNamedLiteralTable,
	readScriptNodes,
} from "../../shared/syntax/read-program.mjs";

const MULTIPLICATION_SUFFIX = /\*\s*$/;
const HEXADECIMAL_PREFIX = /^0x/i;
const JAVASCRIPT_EXTENSION = /\.m?js$/;
const BROWSER_TOOL_TEST_SUFFIX = /\.browser\.test\.mjs$/;

const RAW_CSS =
	/(?<![\w.#-])(-?\d*\.?\d+)(px|rem|em|ms|s|deg|vh|vw|ch)(?![\w-])|#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;
const SELECTOR_TAIL = /^(?:[^"'{};]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')*\{/;
const CSS_QUOTED_TEXT = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\burl\([^)]*\)/gi;
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const CSS_IDENTIFIER_TAIL = /^[-\w]/;
const ALLOWED_NUMBERS = new Set(["0", "1", "-1", "2"]);
const MIN_RADIX = 2;
const MAX_RADIX = 36;
const WHOLE_WINDOW = /^100(s|d|l)?v[hw]$/;
const checkCss = (file, source, findings) => {
	const text = source
		.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
		.replace(/@(media|container|supports)\b[^{]*\{/g, (value) =>
			value.replace(/[^\n]/g, " "),
		);
	const quotedText = [...text.matchAll(CSS_QUOTED_TEXT)];

	for (const match of text.matchAll(RAW_CSS)) {
		if (match[1] === "0") continue;
		if (match[0].startsWith("#")) {
			const after = text.slice(match.index + match[0].length);
			if (SELECTOR_TAIL.test(after)) continue;
			// Biome owns unquoted hex colors. A hash in text or a URL is not a color node.
			if (
				HEX_COLOR.test(match[0]) &&
				!CSS_IDENTIFIER_TAIL.test(after) &&
				!quotedText.some(
					(quoted) =>
						quoted.index < match.index &&
						match.index < quoted.index + quoted[0].length,
				)
			)
				continue;
		}
		if (
			match[0] === "1em" &&
			MULTIPLICATION_SUFFIX.test(text.slice(0, match.index))
		)
			continue;
		if (WHOLE_WINDOW.test(match[0])) continue;
		const line = text.slice(0, match.index).split("\n").length;
		findings.push(`${file}:${line}: raw "${match[0]}"`);
	}
};
const isRadixArgument = (node) => {
	if (node.type !== "CallExpression") return;

	const { callee, arguments: args } = node;

	if (callee.type === "Identifier" && callee.name === "parseInt")
		return args[1];
	if (callee.type !== "MemberExpression" || callee.computed) return;
	if (callee.property.name === "toString") return args[0];
	if (callee.property.name === "parseInt" && callee.object.name === "Number")
		return args[1];
};

const isStandardRadix = (node) => {
	return (
		node?.type === "Literal" &&
		Number.isInteger(node.value) &&
		node.value >= MIN_RADIX &&
		node.value <= MAX_RADIX
	);
};

const writeStructuredNumbers = (node, exempt) => {
	if (!node) return;
	switch (node.type) {
		case "ObjectExpression":
			for (const property of node.properties) {
				if (property.type !== "Property" || property.computed) continue;
				if (property.key.type === "Literal") exempt.add(property.key);
				writeStructuredNumbers(property.value, exempt);
			}
			break;
		case "ArrayExpression":
			for (const element of node.elements)
				writeStructuredNumbers(element, exempt);
			break;
		case "MemberExpression":
			if (node.computed && node.property.type === "Literal")
				exempt.add(node.property);
			break;
		case "UnaryExpression":
			if (node.operator === "-" && node.argument.type === "Literal")
				exempt.add(node.argument);
			break;
		case "Literal":
			exempt.add(node);
			break;
		default:
			break;
	}
};

const readNamedNumberDefault = (value, name) => {
	if (value.type !== "CallExpression" || value.callee.name !== "Number") return;

	const input = value.arguments[0];

	if (input?.operator === "??") return input.right;
	if (input?.type !== "CallExpression" || input.callee.name !== "flag") return;

	const { length } = input.arguments;
	const flag = input.arguments[length - 2];
	const fallback = input.arguments.at(-1);

	return name && flag?.value === name.toLowerCase().replaceAll("_", "-")
		? fallback
		: undefined;
};

const writeConstantArrayNumbers = (content, exempt, declarationLine) => {
	for (const element of content.elements) {
		// Structural values can use hexadecimal notation.
		if (
			(declarationLine !== undefined &&
				element?.loc.start.line === declarationLine) ||
			["ObjectExpression", "ArrayExpression", "MemberExpression"].includes(
				element?.type,
			) ||
			HEXADECIMAL_PREFIX.test(element?.raw ?? "")
		)
			writeStructuredNumbers(element, exempt);
	}
};

const writeNamedConstantNumbers = (node, exempt) => {
	const value = node.init;
	const call = value.type === "CallExpression" ? value.callee : undefined;
	const freezes =
		call?.type === "MemberExpression" &&
		!call.computed &&
		call.object.name === "Object" &&
		call.property.name === "freeze";
	const wrapsCollection =
		freezes ||
		(value.type === "NewExpression" &&
			["Map", "Set"].includes(value.callee.name));
	const content = wrapsCollection ? value.arguments[0] : value;
	const constantString =
		call?.type === "MemberExpression" &&
		!call.computed &&
		call.property.name === "repeat" &&
		typeof call.object.value === "string";

	if (constantString) writeStructuredNumbers(value.arguments[0], exempt);
	writeStructuredNumbers(readNamedNumberDefault(value, node.id.name), exempt);
	if (content?.type === "ArrayExpression" && node.id.type !== "ArrayPattern") {
		writeConstantArrayNumbers(
			content,
			exempt,
			wrapsCollection ? node.loc.start.line : undefined,
		);
	} else {
		writeStructuredNumbers(content, exempt);
	}
	for (const { node: member, path } of readScriptNodes(value)) {
		// A name for the result of a call does not name its arguments.
		if (
			member.loc.start.line === node.loc.start.line &&
			!path.includes(".arguments[")
		)
			exempt.add(member);
	}
};

const isToolNumericSetting = (file, node) => {
	return (
		TOOL_VALUES.toolFile.test(file) &&
		node.type === "VariableDeclarator" &&
		TOOL_VALUES.numericSetting.test(node.id.name ?? "") &&
		!TOOL_VALUES.intrinsicNumber.test(node.id.name) &&
		[...readScriptNodes(node.init ?? {})].some(
			({ node: numberNode }) =>
				numberNode.type === "Literal" && typeof numberNode.value === "number",
		)
	);
};

const readNumberExemptions = (program, file, findings) => {
	const exemptNodes = new Set();

	for (const { node, parent } of readScriptNodes(program)) {
		if (isToolNumericSetting(file, node))
			findings.push(
				`${file}:${node.loc.start.line}: supply ${node.id.name} from tool settings`,
			);
		if (
			node.type === "VariableDeclarator" &&
			isNamedConstant(node.id) &&
			node.init
		)
			writeNamedConstantNumbers(node, exemptNodes);
		else if (isNamedLiteralTable(node, parent))
			writeStructuredNumbers(node.init, exemptNodes);
		const radix = isRadixArgument(node);
		if (isStandardRadix(radix)) exemptNodes.add(radix);
	}

	return exemptNodes;
};

const checkJavaScript = (file, source, { findings, rawNumbers }) => {
	if (findSourceRecordModule(source)) return;

	const program = parseScript(source, file);
	const exemptNodes = readNumberExemptions(program, file, findings);

	for (const { node, parent, path } of readScriptNodes(program)) {
		if (
			node.type !== "Literal" ||
			typeof node.value !== "number" ||
			exemptNodes.has(node)
		)
			continue;
		const negative =
			parent.type === "UnaryExpression" && parent.operator === "-";
		const value = negative ? -node.value : node.value;
		const spelling = (negative ? "-" : "") + node.raw;
		if (!ALLOWED_NUMBERS.has(spelling))
			rawNumbers.push({
				path: file,
				subject: `${path}:${value}`,
				message: `${file}:${node.loc.start.line}: number ${node.raw.startsWith(".") ? value : spelling}`,
			});
	}
};

export const runBareNumbers = (checkContext) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		resolveRelativePath,
		readFileText,
		listCheckFiles,
		buildCheckReport,
		readProductCodePaths,
	} = checkContext;
	const findings = [];
	const rawNumbers = [];
	let filesRead = 0;
	const readCss = (path) => {
		filesRead++;
		checkCss(resolveRelativePath(path), readFileText(path), findings);
	};
	const readJavaScript = (path) => {
		filesRead++;
		const file = resolveRelativePath(path);
		if (!TOOL_VALUES.configFile.test(file)) {
			const source = readFileText(path);
			checkJavaScript(file, source, { findings, rawNumbers });
			findings.push(...readSettingFindings(path, source, checkContext));
		}
	};

	for (const product of selectedProducts) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		for (const filePath of readProductCodePaths(sourceFolder, (fileName) =>
			fileName.endsWith(".css"),
		))
			readCss(filePath);
		for (const filePath of readProductCodePaths(
			sourceFolder,
			(fileName) =>
				fileName !== COMMAND_PATHS.renderPagesModule &&
				JAVASCRIPT_EXTENSION.test(fileName),
		))
			readJavaScript(filePath);
	}
	// Browser proofs carry the measured values they assert.
	const isToolTest = (member) =>
		member.endsWith(SHARED_PATHS.unitTestSuffix) &&
		member.startsWith(`${REPOSITORY_LAYOUT.siteBrowserTests}/`);
	const isScriptOwned = (path) => {
		const member = resolveRelativePath(path);

		if (
			member.startsWith(REPOSITORY_LAYOUT.siteUnitPrefix) ||
			member.startsWith(REPOSITORY_LAYOUT.siteIntegrationPrefix) ||
			isToolTest(member) ||
			member.startsWith(`${REPOSITORY_LAYOUT.siteTestSupport}/`) ||
			member.startsWith(`${REPOSITORY_LAYOUT.siteTestFixtures}/`) ||
			member.startsWith(REPOSITORY_LAYOUT.forestBrowserTestPrefix) ||
			(member.startsWith(`${REPOSITORY_LAYOUT.playedGamesTests}/`) &&
				member.endsWith(SHARED_PATHS.unitTestSuffix))
		)
			return false;
		if (!member.startsWith(`${REPOSITORY_LAYOUT.toolFolder}/`)) return true;
		if (
			member.includes("/fixtures/") ||
			member.startsWith("scripts/shared/testing/")
		)
			return false;
		if (!member.endsWith(SHARED_PATHS.unitTestSuffix)) return true;

		return BROWSER_TOOL_TEST_SUFFIX.test(member);
	};

	if (!selectedProduct) {
		for (const filePath of ["views", "styles"].flatMap((role) =>
			listCheckFiles(
				join(root, REPOSITORY_LAYOUT.familyFolder, role),
				(fileName) => fileName.endsWith(".css"),
			),
		))
			readCss(filePath);
		for (const filePath of listCheckFiles(
			join(root, REPOSITORY_LAYOUT.familyFolder),
			(fileName) => JAVASCRIPT_EXTENSION.test(fileName),
		))
			readJavaScript(filePath);
		for (const folder of ["tests", "scripts"])
			for (const filePath of listCheckFiles(
				join(root, folder),
				(fileName, path) =>
					JAVASCRIPT_EXTENSION.test(fileName) && isScriptOwned(path),
			))
				readJavaScript(filePath);
	}
	findings.push(...rawNumbers.map(({ message }) => message));
	findings.push(...readMotionTimingFindings(checkContext));
	findings.push(...readScreenConditionFindings(checkContext));
	return buildCheckReport("bare-numbers", findings, [
		[
			filesRead,
			"stylesheets and scripts",
			"no stylesheet and no script in scope",
		],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runBareNumbers(context));
}
