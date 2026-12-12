// Bundle an ordered entry of direct CSS or token imports. Components cannot import; URLs must be absolute or embedded.
// Resolve named media queries in import order before esbuild loads the sources concurrently.
//   node scripts/build/css.mjs <site>
import { MINIFY_BUNDLES } from "./bundle-settings.mjs";
import { realpathSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { readSiteBuild } from "./places.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const IMPORT = /\s*@import\s+["'](\.{1,2}\/[^"'\r\n]+)["']\s*;/gy;
const QUERY = /^--q-[a-z-]+$/;
const NAMED_QUERY = /\((--q-[a-z-]+)\)/g;
const MEDIA_QUERY = /@media ([^{]+)/g;

export function stylesheetSourcePaths(root, entry) {
	const sources = openSourceFiles(root);
	const contents = sources
		.read(entry, "utf8")
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.trim();
	const paths = [entry];
	let offset = 0;
	while (offset < contents.length) {
		IMPORT.lastIndex = offset;
		const match = IMPORT.exec(contents);
		if (!match)
			throw new Error(
				`css: ${entry} holds something other than a direct @import`,
			);
		const path = sources.resolveImportPath(entry, match[1]);
		if (paths.includes(path))
			throw new Error(`css: ${entry} imports ${path} twice`);
		if (!path.endsWith(".css") && !sources.isTokenFile(path))
			throw new Error(`css: ${entry} imports a non-stylesheet ${path}`);
		paths.push(path);
		offset = IMPORT.lastIndex;
	}
	if (paths.length === 1) throw new Error(`css: ${entry} holds no imports`);
	return paths;
}

function resolveMediaQuery(media, file, queries) {
	return media.replace(NAMED_QUERY, (_match, name) => {
		if (!queries.has(name))
			throw new Error(
				`css: ${file} names the query ${name}, which no tokens file before it holds`,
			);
		return queries.get(name);
	});
}

function renderTokens(sources, file, queries) {
	const { items } = JSON.parse(sources.read(file, "utf8"));
	const blocks = [];
	for (const item of items) {
		if (item.$comment !== undefined) continue;
		const tokens = item.tokens.flatMap((token) =>
			token.$conditions
				? JSON.parse(sources.read(token.$conditions, "utf8")).map(
						({ name, predicate }) => ({
							name: "--" + name,
							$value: predicate,
						}),
					)
				: [token],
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
				? `@media ${resolveMediaQuery(item.media, file, queries)} {\n${block}\n}`
				: block,
		);
	}
	return blocks.join("\n");
}

function checkedCss(sources, file, queries) {
	const contents = sources.isTokenFile(file)
		? renderTokens(sources, file, queries)
		: sources
				.read(file, "utf8")
				.replace(
					MEDIA_QUERY,
					(_match, media) =>
						`@media ${resolveMediaQuery(media, file, queries)}`,
				);
	const bare = contents.replace(/\/\*[\s\S]*?\*\//g, "");
	if (/@import\b/i.test(bare)) throw new Error(`css: ${file} holds an @import`);
	for (const [, doubleQuoted, singleQuoted, unquoted] of bare.matchAll(
		/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi,
	)) {
		const url = (doubleQuoted ?? singleQuoted ?? unquoted).trim();
		if (!/^(data|https?):/i.test(url))
			throw new Error(`css: ${file} holds a relative url(${url})`);
	}
	return contents;
}

async function bundleStyles(
	root,
	entry,
	layer,
	{ registerLayer = false, applicationQueries } = {},
) {
	const sources = openSourceFiles(root);
	const [main, ...imports] = stylesheetSourcePaths(root, entry);
	const entryPath = realpathSync(sources.locate(main));
	const queries = new Map(applicationQueries);
	const contents = new Map(
		imports.map((file) => [
			realpathSync(sources.locate(file)),
			checkedCss(sources, file, queries),
		]),
	);
	contents.set(entryPath, sources.read(main, "utf8"));
	const result = await build({
		absWorkingDir: root,
		entryPoints: [entryPath],
		bundle: true,
		write: false,
		minify: MINIFY_BUNDLES,
		minifyWhitespace: true,
		target: "esnext",
		charset: "utf8",
		legalComments: "inline",
		plugins: [
			{
				name: "stylesheet-sources",
				setup(builder) {
					builder.onLoad({ filter: /\.(?:css|json)$/ }, ({ path }) => {
						const css = contents.get(path);
						if (css === undefined)
							throw new Error(
								`css: ${path} is outside the checked stylesheet set`,
							);
						return { contents: css, loader: "css", resolveDir: dirname(path) };
					});
				},
			},
		],
	});
	const css = result.outputFiles[0].text.trimEnd();
	return {
		count: imports.length,
		css: `${registerLayer ? `@layer ${layer};\n` : ""}@layer ${layer} {\n${css}\n}\n`,
	};
}

function readApplicationQueries(root, entry) {
	const sources = openSourceFiles(root);
	const queries = new Map();
	if (entry && sources.exists(entry)) {
		for (const file of stylesheetSourcePaths(root, entry)) {
			if (sources.isTokenFile(file)) renderTokens(sources, file, queries);
		}
	}
	return queries;
}

export function* stylesheetQueryScopes(root, application, screens = []) {
	const sources = openSourceFiles(root);
	const applicationQueries = readApplicationQueries(root, application);
	for (const entry of [application, ...screens]) {
		if (!entry || !sources.exists(entry)) continue;
		const queries =
			entry === application ? new Map() : new Map(applicationQueries);
		for (const file of stylesheetSourcePaths(root, entry)) {
			if (sources.isTokenFile(file)) renderTokens(sources, file, queries);
			else yield { file, queries: new Map(queries) };
		}
	}
}

export async function renderScreenStyles(manifest, root = ROOT) {
	const entries = Object.entries(manifest.screenStyles ?? {});
	if (!entries.length) return [];
	// Screen styles can use an available application entry's queries without repeating its declarations.
	const applicationQueries = readApplicationQueries(
		root,
		manifest.styles.entry,
	);
	return Promise.all(
		entries.map(async ([file, entry]) => [
			file,
			(
				await bundleStyles(root, entry, manifest.styles.layer, {
					applicationQueries,
				})
			).css,
		]),
	);
}

if (
	process.argv[1] &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	const site = process.argv[2];
	const styles = readSiteBuild(site)?.styles;
	if (!styles) {
		console.error("usage: node scripts/build/css.mjs <site>");
		process.exit(2);
	}
	try {
		const { css, count } = await bundleStyles(
			ROOT,
			styles.entry,
			styles.layer,
			{ registerLayer: true },
		);
		const destination = join(ROOT, "dist", styles.out);
		mkdirSync(dirname(destination), { recursive: true });
		writeFileSync(destination, css);
		console.log(
			`css ${site}: ${count} sources in one layer → dist/${styles.out}, 0 faults`,
		);
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
