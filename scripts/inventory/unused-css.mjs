// Inventory rules for which every selector requires a class absent from built markup and script words.
//   node scripts/inventory/unused-css.mjs <dist folder>
// Conservative for selector lists, attribute values, functional pseudo-classes and script word fragments.
// Computed class names and runtime data are beyond this text scan. Findings are candidates and exit 0.
import { extname, relative, resolve } from "node:path";
import { parse, walk as nodes } from "../check/html.mjs";
import { read, walk } from "../check/lib.mjs";

const QUOTED = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs;
const GROUP =
	/^@(media|supports|container|layer|scope|starting-style|document)\b/i;

// Match only literal classes outside brackets and parentheses. A class inside :not(), :is() or an
// attribute value does not have to occur on any element. Escaped selectors need a full CSS parser.
function requiredClasses(selector) {
	if (selector.includes("\\")) return [];
	let depth = 0;
	let plain = "";
	for (const ch of selector.replace(QUOTED, '""')) {
		if (ch === "(" || ch === "[") depth++;
		plain += depth || ch === "]" || ch === ")" ? " " : ch;
		if (ch === ")" || ch === "]") depth--;
	}
	return [...plain.matchAll(/\.([\w\p{L}\p{M}\p{N}-]+)/gu)].map(
		(match) => match[1],
	);
}

// The same quoted tokens that protect a comma in a selector protect braces in declaration strings.
function* rules(css) {
	const blocks = [true];
	let start = 0;
	let commas = [];
	let depth = 0;
	for (const token of css.matchAll(
		/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\[\s\S]|[()[\]{},;]/g,
	)) {
		const [ch] = token;
		if (ch === "(" || ch === "[") depth++;
		if (ch === ")" || ch === "]") depth--;
		if (depth) continue;
		if (ch === ",") commas.push(token.index);
		if (ch === "{") {
			const prelude = css
				.slice(start, token.index)
				.replace(/\/\*[\s\S]*?\*\//g, "")
				.trim();
			if (blocks.at(-1) && prelude && !prelude.startsWith("@")) {
				const ends = [...commas, token.index];
				const selectors = ends.map((end, i) =>
					css
						.slice(i ? ends[i - 1] + 1 : start, end)
						.replace(/\/\*[\s\S]*?\*\//g, "")
						.trim(),
				);
				yield { prelude, selectors };
			}
			blocks.push(
				blocks.at(-1) && (GROUP.test(prelude) || !prelude.startsWith("@")),
			);
		}
		if (ch === "}") blocks.pop();
		if (ch === "{" || ch === "}" || ch === ";") {
			start = token.index + 1;
			commas = [];
		}
	}
}

function inventory(dist) {
	const classes = new Set();
	const words = new Set();
	const fragments = new Set();
	const sheets = [];
	const addScript = (script) => {
		for (const [word] of script.matchAll(/[\w\p{L}\p{M}\p{N}-]+/gu)) {
			words.add(word);
			if (word.startsWith("-") || word.endsWith("-")) fragments.add(word);
		}
	};
	const files = walk(dist, (name) => /\.(?:html|svg|css|m?js)$/.test(name));
	let pages = 0;
	for (const file of files) {
		const source = read(file);
		const name = relative(dist, file);
		const kind = extname(file);
		if (kind === ".css") sheets.push({ name, source });
		else if (kind.endsWith("js")) addScript(source);
		else {
			if (kind === ".html") pages++;
			for (const node of nodes(parse(source))) {
				for (const word of (node.attributes?.class ?? "").split(/\s+/))
					if (word) classes.add(word);
				for (const [key, value] of Object.entries(node.attributes ?? {}))
					if (/^on/i.test(key)) addScript(value);
				if (node.name === "script")
					addScript(node.children.map((child) => child.text).join(""));
				if (node.name === "style")
					sheets.push({
						name: name + ":" + node.line,
						source: node.children.map((child) => child.text).join(""),
					});
			}
		}
	}
	if (!pages) throw new Error("no built HTML pages in " + dist);
	const pieces = [...fragments];
	const absent = (name) =>
		!classes.has(name) &&
		!words.has(name) &&
		!pieces.some(
			(piece) =>
				piece !== "-" && (name.startsWith(piece) || name.endsWith(piece)),
		);
	let scanned = 0,
		unused = 0;
	for (const { name, source } of sheets) {
		for (const { prelude, selectors } of rules(source)) {
			scanned++;
			const reasons = selectors.map((selector) =>
				requiredClasses(selector).find(absent),
			);
			if (!reasons.length || !reasons.every(Boolean)) continue;
			unused++;
			console.log(
				`${name}  ${prelude}  (absent class per selector: ${reasons.join(", ")})`,
			);
		}
	}
	console.log(
		`unused-css: ${pages} pages, ${sheets.length} stylesheets, ${scanned} rules read, ${unused} possibly unused rules`,
	);
}

try {
	const [dist, ...extra] = process.argv.slice(2);
	if (!dist || extra.length) throw new Error("expected a built site folder");
	inventory(resolve(dist));
} catch (error) {
	console.error("unused-css: " + error.message);
	process.exitCode = 2;
}
