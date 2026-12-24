import { dirname, join } from "node:path";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { SCREEN_STANDARD } from "../../shared/config/screen-standard.mjs";
import { isTokenFile } from "../../shared/repository/source-entries.mjs";

const QUERY_NAME = /^--condition-[a-z-]+$/;

const AUTHORED_CSS = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;

const CSS_QUERIES = /@(media|container)\b\s*([^{}]+)\{/gi;

const CSS_DECLARATIONS = /(?:^|[;{])\s*(--condition-[a-z-]+)\s*:/g;

const NAMED_CONDITION = /\((--condition-[a-z-]+)\)/g;

const TOKEN_FILE_EXTENSION = /\.tokens\.(?:mjs|json)$/;

const normalize = (predicate) =>
	predicate
		.trim()
		.toLowerCase()
		.replace(/\s*([():,<>])\s*/g, "$1")
		.replace(/\s+/g, " ");

const readCssQueries = (path, source) => {
	const css = source.replace(AUTHORED_CSS, (match) =>
		match.replace(/[^\n]/g, " "),
	);
	const queries = [...css.matchAll(CSS_QUERIES)].map((match) => ({
		path,
		kind: match[1].toLowerCase(),
		predicate: match[2],
		line: css.slice(0, match.index).split("\n").length,
	}));
	return { css, queries };
};

const readConditions = (record) =>
	Array.isArray(record)
		? record.map(({ name, predicate, description }) => ({
				name: `--${name}`,
				predicate,
				description,
			}))
		: record.items.flatMap(({ tokens = [] }) =>
				tokens.map(({ name, $value }) => ({ name, predicate: $value })),
			);

const readConditionFile = (file, readFileText) =>
	readConditions(readSourceRecord(readFileText(file))).filter(({ name }) =>
		QUERY_NAME.test(name),
	);

const isContainerThreshold = (name, tokenPath, queries) => {
	const uses = queries.filter(({ predicate }) =>
		[...predicate.matchAll(NAMED_CONDITION)].some(
			([, query]) => query === name,
		),
	);
	const stem = tokenPath.replace(TOKEN_FILE_EXTENSION, "");
	return (
		uses.some(({ path }) => path === `${stem}.css`) &&
		uses.every(
			({ kind, path }) =>
				kind === "container" && dirname(path) === dirname(stem),
		)
	);
};

const addCondition = (conditions, { path, name, predicate }, findings) => {
	const normalized = normalize(predicate);
	const prior = conditions.find(
		(condition) =>
			condition.name === name || condition.normalized === normalized,
	);
	if (prior) {
		findings.push(
			`${path}: ${name} repeats a screen condition in ${prior.path}`,
		);
		return;
	}
	conditions.push({ name, normalized, path });
};

const checkQueries = (queries, conditions, findings) => {
	for (const { path, kind, predicate, line } of queries) {
		if (!predicate.replace(NAMED_CONDITION, "").includes("(")) continue;
		const normalized = normalize(predicate);
		const named =
			kind === "media" &&
			(conditions.find((condition) => normalized === condition.normalized) ??
				conditions.find((condition) =>
					normalized.includes(condition.normalized),
				));
		findings.push(
			named
				? `${path}:${line}: use ${named.name} for that media condition`
				: `${path}:${line}: use a named ${kind} condition`,
		);
	}
};

const checkConditionHomes = (
	context,
	{ scope, conditionFile, queries },
	findings,
) => {
	const { listCheckFiles, readFileText, resolveRelativePath } = context;
	for (const file of listCheckFiles(scope, (_name, path) =>
		isTokenFile(path, BUNDLE_SETTINGS.tokenSuffixes),
	)) {
		const path = resolveRelativePath(file);
		if (path === conditionFile) continue;
		for (const { name } of readConditionFile(file, readFileText)) {
			if (!isContainerThreshold(name, path, queries))
				findings.push(`${path}: declare ${name} in ${conditionFile}`);
		}
	}
};

const readQueriesInScope = (context, { scope, conditionFile }, findings) => {
	const { listCheckFiles, readFileText, resolveRelativePath } = context;
	return listCheckFiles(scope, (name) => name.endsWith(".css")).flatMap(
		(file) => {
			const path = resolveRelativePath(file);
			const { css, queries } = readCssQueries(path, readFileText(file));
			for (const [, name] of css.matchAll(CSS_DECLARATIONS))
				findings.push(`${path}: declare ${name} in ${conditionFile}`);
			return queries;
		},
	);
};

export const readScreenConditionFindings = (context) => {
	const { root, selectedProducts, hasPath, readFileText } = context;
	const findings = [];
	const enrolled = SCREEN_STANDARD.sites.filter((site) =>
		selectedProducts.includes(site),
	);
	const familyFile = join(root, SCREEN_STANDARD.familyConditions);
	const familyConditions = [];
	if (enrolled.length) {
		const shared = join(root, REPOSITORY_LAYOUT.familyFolder);
		const familyQueries = readQueriesInScope(
			context,
			{ scope: shared, conditionFile: SCREEN_STANDARD.familyConditions },
			findings,
		);
		if (hasPath(familyFile))
			for (const condition of readConditionFile(familyFile, readFileText))
				addCondition(
					familyConditions,
					{ ...condition, path: SCREEN_STANDARD.familyConditions },
					findings,
				);
		checkConditionHomes(
			context,
			{
				scope: shared,
				conditionFile: SCREEN_STANDARD.familyConditions,
				queries: familyQueries,
			},
			findings,
		);
		checkQueries(familyQueries, familyConditions, findings);
	}
	for (const product of enrolled) {
		const conditionFile = SCREEN_STANDARD.siteConditions.replace(
			"{product}",
			product,
		);
		const scope = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		const queries = readQueriesInScope(
			context,
			{ scope, conditionFile },
			findings,
		);
		const conditions = [...familyConditions];
		const file = join(root, conditionFile);
		if (hasPath(file)) {
			for (const condition of readConditionFile(file, readFileText)) {
				if (!condition.description?.trim())
					findings.push(
						`${conditionFile}: give ${condition.name} a content reason`,
					);
				addCondition(
					conditions,
					{ ...condition, path: conditionFile },
					findings,
				);
			}
		}
		checkConditionHomes(context, { scope, conditionFile, queries }, findings);
		checkQueries(queries, conditions, findings);
	}
	return findings;
};
