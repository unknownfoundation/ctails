// Resolve named media queries in entry order so concurrent bundling cannot change their meaning.

import { realpathSync } from "node:fs";
import { dirname } from "node:path";
import { build } from "esbuild";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { isTokenFile } from "../repository/source-entries.mjs";

const CSS_IMPORT_AT_RULE = /@import\b/i;

const EMBEDDED_OR_REMOTE_URL = /^(data|https?):/i;

const STYLE_INPUT_EXTENSION = /\.(?:css|json|mjs)$/;

const IMPORT = /\s*@import\s+["'](\.{1,2}\/[^"'\r\n]+)["']\s*;/gy;

const QUERY = /^--condition-[a-z-]+$/;

const NAMED_QUERY = /\((--condition-[a-z-]+)\)/g;

const STYLESHEET_QUERY = /@(media|container) ([^{]+)/g;

const WRAPPED_SCOPE =
	/\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|(^[ \t]*@scope \()[ \t]*\r?\n[ \t]*(?![ \t\r\n"']|\/\*)/gm;

const parseStylesheetEntry = (sources, entry, tokenSuffixes) => {
	const contents = sources.read(entry, "utf8");
	const syntax = contents.replace(/\/\*[\s\S]*?\*\//g, "").trim();
	const paths = [entry];
	let offset = 0;

	while (offset < syntax.length) {
		IMPORT.lastIndex = offset;
		const match = IMPORT.exec(syntax);
		if (!match)
			throw new Error(
				`css: ${entry} holds something other than a direct @import`,
			);
		const path = sources.resolveImportPath(entry, match[1]);
		if (paths.includes(path))
			throw new Error(`css: ${entry} imports ${path} twice`);
		if (!(path.endsWith(".css") || isTokenFile(path, tokenSuffixes)))
			throw new Error(`css: ${entry} imports a non-stylesheet ${path}`);
		paths.push(path);
		offset = IMPORT.lastIndex;
	}
	if (paths.length === 1) throw new Error(`css: ${entry} holds no imports`);

	return { contents, paths };
};

const resolveQuery = (condition, file, queries) => {
	return condition.replace(NAMED_QUERY, (_match, name) => {
		if (!queries.has(name))
			throw new Error(
				`css: ${file} names the query ${name}, which no tokens file before it holds`,
			);

		return queries.get(name);
	});
};

const readConditionTokens = (sources, { $conditions, $group }) => {
	const record = readSourceRecord(sources.read($conditions, "utf8"));
	if (!$group)
		return record.map(({ name, predicate }) => ({
			name: `--${name}`,
			$value: predicate,
		}));

	const declared = record.items.find(({ group }) => group === $group)?.tokens;
	if (!declared)
		throw new Error(`css: ${$conditions} has no condition group ${$group}`);
	return declared;
};

const renderTokens = (sources, file, queries) => {
	const { items } = readSourceRecord(sources.read(file, "utf8"));
	const blocks = [];

	for (const item of items) {
		if (item.$comment !== undefined) continue;
		const tokens = item.tokens.flatMap((token) =>
			token.$conditions ? readConditionTokens(sources, token) : [token],
		);
		const declarations = [];
		for (const token of tokens) {
			if (token.$comment !== undefined) continue;
			if (QUERY.test(token.name)) queries.set(token.name, token.$value);
			declarations.push(`${token.name}: ${token.$value};`);
		}
		const block = `${item.selector} {\n${declarations.join("\n")}\n}`;
		blocks.push(
			item.media
				? `@media ${resolveQuery(item.media, file, queries)} {\n${block}\n}`
				: block,
		);
	}

	return blocks.join("\n");
};

const readCheckedStylesheet = (sources, file, { queries, tokenSuffixes }) => {
	const contents = isTokenFile(file, tokenSuffixes)
		? renderTokens(sources, file, queries)
		: sources
				.read(file, "utf8")
				.replace(
					STYLESHEET_QUERY,
					(_match, rule, condition) =>
						`@${rule} ${resolveQuery(condition, file, queries)}`,
				);
	const bare = contents.replace(/\/\*[\s\S]*?\*\//g, "");

	if (CSS_IMPORT_AT_RULE.test(bare))
		throw new Error(`css: ${file} holds an @import`);
	for (const [, doubleQuoted, singleQuoted, unquoted] of bare.matchAll(
		/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi,
	)) {
		const url = (doubleQuoted ?? singleQuoted ?? unquoted).trim();
		if (!EMBEDDED_OR_REMOTE_URL.test(url))
			throw new Error(`css: ${file} holds a relative url(${url})`);
	}

	// The formatter wraps long scope roots; the compiler needs the selector beside the opening parenthesis.
	return contents.replace(WRAPPED_SCOPE, (match, opening) => opening ?? match);
};

const readApplicationQueries = (sources, entry, tokenSuffixes) => {
	const queries = new Map();

	if (entry && sources.exists(entry)) {
		for (const file of parseStylesheetEntry(sources, entry, tokenSuffixes)
			.paths) {
			if (isTokenFile(file, tokenSuffixes))
				renderTokens(sources, file, queries);
		}
	}

	return queries;
};

export const listStylesheetSourcePaths = (root, entry, tokenSuffixes) => {
	return parseStylesheetEntry(buildSourceFileReader(root), entry, tokenSuffixes)
		.paths;
};

export const buildStylesheetBundle = async (
	root,
	entry,
	{
		layer,
		stylesheetOptions: { bundle, registerLayer = false, applicationQueries },
		readInputs: {
			sources = buildSourceFileReader(root),
			readPath = realpathSync,
			bundleCss = build,
		} = {},
	},
) => {
	const { tokenSuffixes } = bundle;
	const input = parseStylesheetEntry(sources, entry, tokenSuffixes);
	const [, ...imports] = input.paths;
	const entryPath = readPath(sources.locate(entry));
	const queries = new Map(applicationQueries);
	const contents = new Map(
		imports.map((file) => [
			readPath(sources.locate(file)),
			readCheckedStylesheet(sources, file, { queries, tokenSuffixes }),
		]),
	);

	contents.set(entryPath, input.contents);

	const result = await bundleCss({
		absWorkingDir: root,
		entryPoints: [entryPath],
		bundle: true,
		write: false,
		minify: bundle.minify,
		minifyWhitespace: true,
		target: bundle.target,
		charset: "utf8",
		legalComments: "inline",
		plugins: [
			{
				name: "stylesheet-sources",
				setup(builder) {
					builder.onLoad(
						{ filter: new RegExp(STYLE_INPUT_EXTENSION) },
						({ path }) => {
							const css = contents.get(path);

							if (css === undefined)
								throw new Error(
									`css: ${path} is outside the checked stylesheet set`,
								);

							return {
								contents: css,
								loader: "css",
								resolveDir: dirname(path),
							};
						},
					);
				},
			},
		],
	});
	const css = result.outputFiles[0].text.trimEnd();

	return {
		count: imports.length,
		css: `${registerLayer ? `@layer ${layer};\n` : ""}@layer ${layer} {\n${css}\n}\n`,
	};
};

export const renderScreenStyles = async (
	{ screenStyles, styles, readInputs = {} },
	root,
	bundle,
) => {
	const entries = Object.entries(screenStyles ?? {});

	if (!entries.length) return [];

	// Screen styles can use an available application entry's queries without repeating its declarations.
	const sources = readInputs.sources ?? buildSourceFileReader(root);
	const applicationQueries = readApplicationQueries(
		sources,
		styles.entry,
		bundle.tokenSuffixes,
	);

	return await Promise.all(
		entries.map(async ([file, entry]) => [
			file,
			(
				await buildStylesheetBundle(root, entry, {
					layer: styles.layer,
					stylesheetOptions: { bundle, applicationQueries },
					readInputs: { ...readInputs, sources },
				})
			).css,
		]),
	);
};
