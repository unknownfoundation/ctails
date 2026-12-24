import { join } from "node:path";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { isTokenFile } from "../../shared/repository/source-entries.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const MOTION_SHORTHAND_PROPERTY = /^(?:-webkit-)?(?:animation|transition)$/;

const DECLARATION =
	/(?:^|(?<=[;{]))\s*(--[\w-]+|(?:-webkit-)?(?:animation|transition)(?:-[\w-]+)?)\s*:\s*([^;{}]+)/gm;

const TIMING =
	/(?<![\w-])(?:-?(?:\d*\.)?\d+(?:ms|s)\b|(?:ease(?:-in(?:-out)?|-out)?|linear|step-start|step-end)\b(?!-)|(?:cubic-bezier|steps|linear)\s*\()/i;

const REFERENCE = /var\(\s*(--[\w-]+)/g;

const INACTIVE =
	/^(?:none|initial|inherit|unset|revert(?:-layer)?)(?:\s*!important)?$/;

const TIMING_PROPERTY = /-(duration|delay|timing-function)$/;

const STYLESHEET = /\.css$/;

const SCRIPT = /\.m?js$/;

const CSS_COMMENTS = /\/\*[\s\S]*?\*\//g;

const PRODUCT_PATH = /^(?:src|data)\/([^/]+)\//;

const DURATION_TOKEN = /^--duration-/;

const EASING_TOKEN = /^--easing-/;

const readInlineDeclarations = (path, program, { declarations, findings }) => {
	for (const { node } of readScriptNodes(program)) {
		if (node.type !== "AssignmentExpression" || node.operator !== "=") continue;
		const property = readMemberName(node.left);
		if (
			!["animation", "transition"].includes(property) ||
			readMemberName(node.left.object) !== "style"
		)
			continue;
		const value = readString(node.right);
		if (value === "") continue;
		if (value === undefined) {
			findings.push(
				`${path}: ${property} must declare its family timing with CSS variables`,
			);
			continue;
		}
		declarations.push({ path, property, value: value.trim() });
	}
};

const parseTimingParts = (value) => {
	let depth = 0;
	let start = 0;
	const parts = [];

	for (let index = 0; index < value.length; index++) {
		const symbol = value[index];
		if (symbol === "(") depth++;
		if (symbol === ")") depth--;
		if (symbol === "," && !depth) {
			parts.push(value.slice(start, index).trim());
			start = index + 1;
		}
	}

	return [...parts, value.slice(start).trim()];
};

const resolvesFamilyTiming = (name, allowed, { aliases, seen = new Set() }) => {
	if (allowed.has(name)) return true;
	if (seen.has(name)) return false;

	const values = aliases.get(name) ?? [];

	return (
		values.length > 0 &&
		values.every(
			(value) =>
				typeof value === "string" &&
				!TIMING.test(value) &&
				[...value.matchAll(REFERENCE)].some(([, reference]) =>
					resolvesFamilyTiming(reference, allowed, {
						aliases,
						seen: new Set([...seen, name]),
					}),
				),
		)
	);
};

const findTimingProblem = (
	{ property, value },
	{ durations: motionDurations, easings: motionEasings, aliases },
) => {
	if (TIMING.test(value)) return "uses raw timing";

	const kind = TIMING_PROPERTY.exec(property)?.[1];

	if (!(kind || MOTION_SHORTHAND_PROPERTY.test(property))) return null;
	for (const part of parseTimingParts(value)) {
		if (INACTIVE.test(part)) continue;
		const references = [...part.matchAll(REFERENCE)].map(([, name]) => name);
		const hasTracedValue = (allowed) =>
			references.some((name) =>
				resolvesFamilyTiming(name, allowed, { aliases }),
			);
		if (kind !== "timing-function" && !hasTracedValue(motionDurations))
			return "has no family duration";
		if ((!kind || kind === "timing-function") && !hasTracedValue(motionEasings))
			return "has no family easing";
	}

	return null;
};

const addAlias = (aliases, name, value) => {
	if (!aliases.has(name)) aliases.set(name, []);
	aliases.get(name).push(value);
};

const readTimingTokens = (
	registry,
	familyScale,
	{ aliases, durations, easings },
) => {
	for (const { tokens = [] } of registry.items) {
		for (const { name, $value: value } of tokens) {
			if (!name) continue;
			if (familyScale && DURATION_TOKEN.test(name)) durations.add(name);
			else if (familyScale && EASING_TOKEN.test(name)) easings.add(name);
			else addAlias(aliases, name, value);
		}
	}
};

const readCssDeclarations = (contents, path, { aliases, declarations }) => {
	for (const [, property, value] of contents
		.replace(CSS_COMMENTS, "")
		.matchAll(DECLARATION)) {
		if (property.startsWith("--")) addAlias(aliases, property, value);
		else declarations.push({ path, property, value: value.trim() });
	}
};

const resolveProductAliases = (family, own) => {
	const aliases = new Map(family);
	for (const [name, values] of own)
		aliases.set(name, [...(aliases.get(name) ?? []), ...values]);
	return aliases;
};

const readMotionSource = (file, context, timing) => {
	const path = context.resolveRelativePath(file);
	const contents = context.readFileText(file);
	const scope = PRODUCT_PATH.exec(path)?.[1];
	const aliases = timing.aliases.get(scope) ?? new Map();
	timing.aliases.set(scope, aliases);
	const data = { ...timing, aliases };
	if (isTokenFile(path, BUNDLE_SETTINGS.tokenSuffixes))
		readTimingTokens(
			readSourceRecord(contents),
			path === REPOSITORY_LAYOUT.familyScale,
			data,
		);
	else if (path.endsWith(".css")) readCssDeclarations(contents, path, data);
	else if (SCRIPT.test(path) && path.startsWith(REPOSITORY_LAYOUT.sourcePrefix))
		readInlineDeclarations(path, parseScript(contents, path), timing);
};

export const readMotionTimingFindings = (context) => {
	const { root, selectedProducts, listCheckFiles } = context;
	const findings = [];
	const durations = new Set();
	const easings = new Set();
	const aliases = new Map();
	const declarations = [];
	const timing = { findings, durations, easings, aliases, declarations };
	const folders = [
		REPOSITORY_LAYOUT.familyFolder,
		REPOSITORY_LAYOUT.documentationFolder,
		REPOSITORY_LAYOUT.siteTests,
		REPOSITORY_LAYOUT.toolFolder,
		...selectedProducts.flatMap((product) => [
			REPOSITORY_LAYOUT.sourcePrefix + product,
			REPOSITORY_LAYOUT.dataPrefix + product,
		]),
	];
	const files = folders.flatMap((folder) =>
		listCheckFiles(
			join(root, folder),
			(name, path) =>
				STYLESHEET.test(name) ||
				isTokenFile(name, BUNDLE_SETTINGS.tokenSuffixes) ||
				(SCRIPT.test(name) &&
					context
						.resolveRelativePath(path)
						.startsWith(REPOSITORY_LAYOUT.sourcePrefix)),
		),
	);
	for (const file of files) readMotionSource(file, context, timing);
	for (const token of [...durations, ...easings]) {
		if ([...aliases.values()].some((scope) => scope.has(token)))
			findings.push(
				`${token} may only be defined in ${REPOSITORY_LAYOUT.familyScale}`,
			);
	}
	const family = aliases.get("shared") ?? new Map();
	const productAliases = new Map(
		selectedProducts.map((product) => [
			product,
			resolveProductAliases(family, aliases.get(product) ?? new Map()),
		]),
	);
	for (const declaration of declarations) {
		const { path, property, value } = declaration;
		const scope = PRODUCT_PATH.exec(path)?.[1];
		const problem = findTimingProblem(declaration, {
			durations,
			easings,
			aliases: productAliases.get(scope) ?? family,
		});
		if (problem) findings.push(`${path}: ${property}: ${value} ${problem}`);
	}
	return findings;
};
