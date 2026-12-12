// Bundles a site's stylesheets into one file of its built site, in the order its list gives, all inside one cascade
// layer: a later layer beats an earlier one whatever the selectors' specificity, so the sources keep their order's
// meaning only in one layer.
// The list is the `styles` part of the site's src/<site>/build.json: { "out": "<path in dist>", "layer": "<name>",
// "files": [file, …] }, each file given from the repository's root. A component's motion (`<name>.motion.css`), where it
// has one beside its style (`<name>.css`), follows that file at once. A source holds no relative url() (the faces' stylesheet, which does,
// stays apart and is linked as it is); the tool fails on one, and on a missing file.
//
//   node scripts/build/css.mjs <site>
import { openSourceFiles } from "../repository/source-files.mjs";
import { realpathSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MOTION_BESIDE = /\/([\w-]+)\/\1\.css$/; // a component's style, <name>/<name>.css, which its motion follows
const STRING_OR_COMMENT =
	/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*[\s\S]*?\*\//g;
const CSS_WHITESPACE =
	/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*[\s\S]*?\*\/|\\[\s\S]|[ \t\r\n\f]+/g;
// A media query named once: a token `--q-<name>` holds it (`(max-width: 63.99em)`), so a script reads it by its name,
// and a stylesheet writes `@media (--q-<name>)`, which is written out here as the query the token holds; a name no
// tokens file before it holds is a fault.
const QUERY = /^--q-[a-z-]+$/;
const NAMED_QUERY = /@media \((--q-[a-z-]+)\)/g;
function compactWhitespace(css) {
	return css
		.replace(CSS_WHITESPACE, (token, offset) => {
			if (token.trim()) return token;
			const before = css[offset - 1];
			const after = css[offset + token.length];
			return /[{};]/.test(before) || /[{}]/.test(after) ? "" : " ";
		})
		.trim();
}

function renderStyles(site, root = ROOT) {
	const sources = openSourceFiles(root);
	const list = JSON.parse(
		sources.read(join(root, "src", site, "build.json"), "utf8"),
	).styles;
	const queries = new Map();
	const faults = [];
	// A tokens file (*.tokens.json, the Design Tokens format's shape: each token its `$value`, `$type` where it has a
	// plain one, `$description`) is written as the CSS custom properties it holds, in its own order, under its blocks'
	// selectors (`:root`, or a product's `[data-product="…"]`), its headings as comments. A value may be an expression of
	// other tokens (`calc(var(--s-2) * 2)`): CSS keeps the references; the JSON is the one source. A block that holds
	// only from a width on carries its condition (`"media": "(min-width: 40rem)"`) and is written inside that @media.
	function tokensCss(json) {
		const c = (t) => `/* ${t} */`;
		const out = json.$description ? [c(json.$description)] : [];
		for (const it of json.items) {
			if (it.$comment !== undefined) {
				out.push(c(it.$comment));
				continue;
			}
			const pad = it.media ? "  " : "";
			if (it.media) out.push(`@media ${it.media} {`);
			out.push(`${pad}${it.selector} {`);
			for (const t of it.tokens)
				out.push(
					t.$comment !== undefined
						? `${pad}  ${c(t.$comment)}`
						: `${pad}  ${t.name}: ${t.$value};${site !== "cloudsoup" && t.$description ? `   ${c(t.$description)}` : ""}`,
				);
			out.push(`${pad}}`);
			if (it.media) out.push("}");
		}
		return out.join("\n") + "\n";
	}
	const queriesOf = (json) => {
		for (const it of json.items)
			for (const t of it.tokens || [])
				if (QUERY.test(t.name || "")) queries.set(t.name, t.$value);
	};
	const listed = new Set(list.files);
	const sourcePaths = list.files.flatMap((file) => {
		const motion = file.replace(MOTION_BESIDE, "/$1/$1.motion.css");
		return motion !== file && !listed.has(motion) && sources.exists(motion)
			? [file, motion]
			: [file];
	});
	const layer = list.layer;
	const omitSourceComments =
		site === "cloudballoon" || site === "cloudsoup" || site === "cloudforest";
	const sections = [
		`/* Built stylesheet; not edited by hand. */\n@layer ${layer};\n${list.collapseWhitespace ? `@layer ${layer} {\n` : ""}`,
	];

	for (const file of sourcePaths) {
		const src = join(root, file);
		if (!sources.exists(src)) {
			faults.push(`css: no file ${file}`);
			continue;
		}
		const tokens =
			sources.isTokenFile(file) && JSON.parse(sources.read(src, "utf8"));
		if (tokens) {
			// Resolve width conditions in place, so their declarations retain the authored cascade order.
			for (const item of tokens.items)
				if (item.tokens) {
					item.tokens = item.tokens.flatMap((token) =>
						token.$conditions
							? JSON.parse(
									sources.read(join(root, token.$conditions), "utf8"),
								).map(({ name, predicate, description }) => ({
									name: "--" + name,
									$value: predicate,
									$description: description,
								}))
							: [token],
					);
				}
			queriesOf(tokens);
		}
		const css = tokens
			? tokensCss(tokens)
			: sources.read(src, "utf8").replace(NAMED_QUERY, (m, name) => {
					if (queries.has(name)) return `@media ${queries.get(name)}`;
					faults.push(
						`css: ${file} names the query ${name}, which no tokens file before it holds`,
					);
					return m;
				});
		const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
		for (const m of bare.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g))
			if (!/^(data|https?):/i.test(m[2])) {
				faults.push(`css: ${file} holds a relative url(${m[2]})`);
			}
		if (/@import\b/.test(bare)) {
			faults.push(`css: ${file} holds an @import`);
		}
		// Where removing a comment could join CSS tokens, keep their boundary.
		const shipped =
			omitSourceComments ||
			(site === "cloudsunset" &&
				[
					"src/shared/views/navigation/site-bar.css",
					"src/shared/views/windows/sheet-shapes.css",
				].includes(file))
				? css.replace(STRING_OR_COMMENT, (token, offset) => {
						if (!token.startsWith("/*") || token.startsWith("/*!"))
							return token;
						return /\s/.test(css[offset - 1] ?? " ") ||
							/\s/.test(css[offset + token.length] ?? " ")
							? ""
							: "/**/";
					})
				: css;
		sections.push(
			list.collapseWhitespace
				? `${compactWhitespace(shipped)}\n`
				: `\n@layer ${layer} {\n${shipped.trimEnd()}\n}\n`,
		);
	}
	if (list.collapseWhitespace) sections.push("}\n");
	return {
		css: sections.join(""),
		out: list.out,
		sources: sourcePaths,
		faults,
	};
}

// Opening sheets share the page budget with the game engines. Keep strings
// and escapes verbatim, and keep comment boundaries between adjacent tokens.
function compactSheet(css) {
	const tokens =
		/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|(?:\/\*[\s\S]*?\*\/|[ \t\r\n\f]+)+/g;
	return css
		.replace(tokens, (token) =>
			/^["'\\]/.test(token)
				? token
				: token.replace(/\/\*[\s\S]*?\*\//g, "")
					? " "
					: "/**/",
		)
		.trim();
}

export function renderScreenStyles(manifest, root = ROOT) {
	return Object.entries(manifest.screenStyles ?? {}).map(([file, sources]) => {
		const css = sources
			.map((source) => openSourceFiles(root).read(source, "utf8"))
			.join("\n");
		return [
			file,
			"@layer " +
				manifest.styles.layer +
				" {\n" +
				(file === "table.css" ? css : compactSheet(css)) +
				"}\n",
		];
	});
}

if (
	process.argv[1] &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	const site = process.argv[2];
	if (
		!site ||
		!openSourceFiles().exists(join(ROOT, "src", site, "build.json"))
	) {
		console.error(
			"usage: node scripts/build/css.mjs <site> (src/<site>/build.json)",
		);
		process.exit(2);
	}
	const { css, out, sources, faults } = renderStyles(site);
	const destination = join(ROOT, "dist", out);
	if (!faults.length) {
		mkdirSync(dirname(destination), { recursive: true });
		writeFileSync(destination, css);
	}
	for (const fault of faults) console.error(fault);
	console.log(
		`css ${site}: ${sources.length} sources in one layer → dist/${out}, ${faults.length} faults`,
	);
	process.exitCode = faults.length ? 1 : 0;
}
