import { join } from "node:path";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { SCREEN_STANDARD } from "../../shared/config/screen-standard.mjs";
import { isTokenFile } from "../../shared/repository/source-entries.mjs";

const QUERY_NAME = /^--q-[a-z-]+$/;
const AUTHORED_CSS = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
const CSS_QUERIES = /@(media|container)\b\s*([^{}]+)\{/gi;
const CSS_DECLARATIONS = /(?:^|[;{])\s*(--q-[a-z-]+)\s*:/g;
const NAMED_CONDITION = /\((--q-[a-z-]+)\)/g;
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
				name: "--" + name,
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
		uses.length > 0 &&
		uses.every(
			({ kind, path }) => kind === "container" && path === stem + ".css",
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

const checkMedia = (queries, conditions, findings) => {
	for (const { path, kind, predicate, line } of queries) {
		if (kind !== "media") continue;
		const normalized = normalize(predicate);
		const named =
			conditions.find((condition) => normalized === condition.normalized) ??
			conditions.find((condition) => normalized.includes(condition.normalized));
		if (named)
			findings.push(
				`${path}:${line}: use ${named.name} for that media condition`,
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

export const readScreenConditionFindings = (context) => {
	const {
		root,
		selectedProducts,
		hasPath,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
	} = context;
	const findings = [];
	const enrolled = SCREEN_STANDARD.sites.filter((site) =>
		selectedProducts.includes(site),
	);
	if (enrolled.length) {
		const shared = join(root, REPOSITORY_LAYOUT.familyFolder);
		const familyQueries = listCheckFiles(shared, (name) =>
			name.endsWith(".css"),
		).flatMap(
			(file) =>
				readCssQueries(resolveRelativePath(file), readFileText(file)).queries,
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
	}
	for (const product of enrolled) {
		const conditionFile = SCREEN_STANDARD.siteConditions.replace(
			"{product}",
			product,
		);
		const scope = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		const queries = [];
		const conditions = [];
		for (const file of listCheckFiles(scope, (name) => name.endsWith(".css"))) {
			const path = resolveRelativePath(file);
			const { css, queries: stylesheetQueries } = readCssQueries(
				path,
				readFileText(file),
			);
			queries.push(...stylesheetQueries);
			for (const [, name] of css.matchAll(CSS_DECLARATIONS))
				findings.push(`${path}: declare ${name} in ${conditionFile}`);
		}
		for (const path of [SCREEN_STANDARD.familyConditions, conditionFile]) {
			const file = join(root, path);
			if (!hasPath(file)) continue;
			for (const condition of readConditionFile(file, readFileText)) {
				if (path === conditionFile && !condition.description?.trim())
					findings.push(`${path}: give ${condition.name} a content reason`);
				addCondition(conditions, { ...condition, path }, findings);
			}
		}
		checkConditionHomes(context, { scope, conditionFile, queries }, findings);
		checkMedia(queries, conditions, findings);
	}
	return findings;
};
