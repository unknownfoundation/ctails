// File, folder, key and style names follow the naming conventions and the glossary.
// The names check (docs/development/names.md, Grammar): a file or folder not in kebab-case, a name on the stop list, a name of
// the history or of a place in a row (`strip-3`, `v-ok`, `definition-2`), a words' key off its rule
// (`<namespace>.<thing>[.<part>]`, lowerCamel segments, the namespace its file), a config key not in lowerCamel, a CSS
// class of the history or of a place in a row; and a CSS class, custom property, data attribute, words' key or config
// key that holds a word the glossary rules out (docs/development/glossary.md, "Words every site shares", its "Not" column).
// Its unit is the name of a file or folder, with the words' keys counted beside; a run that reads no name ends red,
// and so does a glossary without its naming table.
//
//   node scripts/check/names.mjs [<site>] [--root=<folder>]
import { localeNamespace } from "../build/words.mjs";
import { basename, dirname, join } from "node:path";
import { openSourceFiles } from "../repository/source-files.mjs";
import {
	pathExists,
	ROOT,
	APPS,
	only,
	rel,
	read,
	walk,
	report,
} from "./lib.mjs";

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LOWER_CAMEL = /^[a-z][a-zA-Z0-9]*$/;
const STOP = [
	"misc",
	"stuff",
	"thing",
	"kit",
	"helpers",
	"utils",
	"new",
	"old",
	"tmp",
	"final",
	"looks",
	"middle",
	"corners",
];
const HISTORY = /(^|-)(v|p|f)-|strip-3|marks-3|sheet-3|-\d+$/;
// Names kept by the site for generated scripts, documentation, fonts and AWS artwork. Asset maps look up the original filenames.
const KEPT = [
	/^fonts\//,
	/\/fonts\//,
	/(^|\/)README\.md$/,
	/(^|\/)NOTE\.md$/,
	/(^|\/)data\.js$/,
];
const ICON_PACKAGE = "src/shared/assets/icons/aws/";
const ICON_MANIFEST = join(ROOT, "src/shared/config/aws-icon-files.json");
// words the glossary rules out for one thing that name another thing in their own right: a dialog's title, an
// easing's "out" and a flame's outer part, a whole turn, the credits of "About this page" (the glossary's `credits.*`),
// a nav element, the raised layer of the palettes, the chip's badge, a card played on the pile, a filter's q and a
// width's query, a setting's options, and the address ?state=timeout the design gives
const OTHER_MEANING = [
	"title",
	"out",
	"whole",
	"credits",
	"nav",
	"raised",
	"badge",
	"played",
	"q",
	"option",
	"timeout",
];
const GLOSSARY_FILE = join(ROOT, "docs", "development", "glossary.md");
const GLOSSARY =
	(pathExists(GLOSSARY_FILE) ? read(GLOSSARY_FILE) : "")
		.split("## Words every site shares")[1]
		?.split("\n## ")[0] || "";
// a row of the table, split on "|": an empty cell, the word, the thing, what it is not, an empty cell
const [WORD, NOT, CELLS] = [1, 3, 5];
const BANNED = new Map(
	GLOSSARY.split("\n")
		.map((l) => l.split("|").map((s) => s.trim()))
		.filter(
			(c) =>
				c.length === CELLS &&
				c[WORD] &&
				c[WORD] !== "Word" &&
				!/^-+$/.test(c[WORD]),
		)
		.flatMap((c) =>
			c[NOT]
				.split(",")
				.map((w) => w.trim())
				.filter((w) => w && !OTHER_MEANING.includes(w))
				.map((w) => [w, c[WORD]]),
		),
);

const NAMESPACE = /^[a-z]+$/; // a words file's name: one lowercase word
const FOREST_CATALOGUE = join(ROOT, "src/cloudforest/config/site.json");
const forestGames = new Set(
	pathExists(FOREST_CATALOGUE) ? JSON.parse(read(FOREST_CATALOGUE)).games : [],
);
const forestWordNamespace =
	/^src\/cloudforest\/locales\/(?:game|game-description|rules)\.json$/;
const forestLayout =
	/^src\/cloudforest\/config\/table-layout(?:\.schema)?\.json$/;
const findings = [];
let manifestsRead = 0;
const packagedIcons = new Set(iconPackagePaths());

function iconPackagePaths() {
	if (!pathExists(ICON_MANIFEST)) return [];
	try {
		const source = read(ICON_MANIFEST);
		manifestsRead++;
		const files = JSON.parse(source)?.files;
		if (files && typeof files === "object" && !Array.isArray(files))
			return Object.keys(files);
		findings.push(`${rel(ICON_MANIFEST)}: files must be an object`);
	} catch (error) {
		const problem =
			error instanceof SyntaxError
				? `invalid JSON (${error.message})`
				: `cannot read manifest (${error.code ?? error.message})`;
		findings.push(`${rel(ICON_MANIFEST)}: ${problem}`);
	}
	return [];
}
// the paths of files and folders whose names were judged, and the words' keys
const judged = new Set();
let keysRead = 0;
// a file's name without its kind: `.tokens.json`, `.schema.json`, a component's `.motion.css`, or one extension
const stem = (n) => n.replace(/(\.tokens|\.schema|\.motion)?\.[a-z0-9]+$/i, "");
// a name's words: kebab parts, lowerCamel parts and a key's segments
const words = (name) =>
	name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.toLowerCase()
		.split(/[-_.]/);
function banned(where, kind, name) {
	const w = words(name).find((x) => BANNED.has(x));
	if (w)
		findings.push(
			`${where}: ${kind} "${name}" says "${w}", which the glossary calls "${BANNED.get(w)}"`,
		);
}
// the CSS classes, custom properties and data attributes of a folder's stylesheets, each judged once
function classes(dir) {
	const seen = new Set();
	for (const f of walk(dir, (n) => n.endsWith(".css"))) {
		const css = read(f).replace(/\/\*[\s\S]*?\*\//g, "");
		for (const m of css.matchAll(/(?<![\w-])\.([a-zA-Z][\w-]*)/g)) {
			const c = m[1];
			if (seen.has(c)) continue;
			seen.add(c);
			if (HISTORY.test(c) || STOP.includes(c))
				findings.push(
					`${rel(f)}: class ".${c}" names its history, its place in a row or a stop word`,
				);
			banned(rel(f), "class", "." + c);
		}
		for (const [, p] of css.matchAll(/--([a-zA-Z][\w-]*)/g))
			if (!seen.has("--" + p)) {
				seen.add("--" + p);
				banned(rel(f), "custom property", "--" + p);
			}
		for (const [, d] of css.matchAll(/\[data-([a-z][a-z-]*)/g))
			if (!seen.has("data-" + d)) {
				seen.add("data-" + d);
				banned(rel(f), "data attribute", "data-" + d);
			}
	}
}
function name(path, n) {
	judged.add(path);
	if (KEPT.some((k) => k.test(path))) return;
	if (
		path.startsWith(ICON_PACKAGE) &&
		packagedIcons.has(path.slice(ICON_PACKAGE.length))
	)
		return;
	const s = stem(n);
	if (!KEBAB.test(s)) findings.push(`${path}: "${n}" is not kebab-case`);
	else if (HISTORY.test(s))
		findings.push(`${path}: "${n}" names its history or its place in a row`);
	if (STOP.some((w) => s.split("-").includes(w)))
		findings.push(`${path}: "${n}" is on the stop list`);
}

const roots = [
	...APPS.flatMap((a) =>
		["src", "data"].map((folder) => join(ROOT, folder, a)),
	),
	join(ROOT, "src/shared"),
];
for (const r of roots) {
	for (const f of walk(r)) {
		const p = rel(f);
		name(p, basename(f));
		for (let folder = dirname(f); ; folder = dirname(folder)) {
			if (!judged.has(rel(folder))) name(rel(folder), basename(folder));
			if (folder === r) break;
		}
	}
}

// the words' keys: in locales/ one file a namespace, named by one lowercase word (the file and the key's first
// segment agree), its keys the rest of the key, each segment lowerCamel, a word a string or { one, many }
const isWord = (v) =>
	typeof v === "string" || (v && typeof v === "object" && "one" in v);
function wordKeys(o, prefix = "") {
	return Object.entries(o).flatMap(([k, v]) =>
		k.startsWith("_")
			? []
			: isWord(v)
				? [prefix + k]
				: v && typeof v === "object" && !Array.isArray(v)
					? wordKeys(v, prefix + k + ".")
					: [],
	);
}
for (const dir of [
	...APPS.map((a) => join(ROOT, "src", a, "locales")),
	join(ROOT, "src/shared", "locales"),
]) {
	for (const f of walk(dir, (n) => n.endsWith(".json"))) {
		const ns = localeNamespace(f);
		if (!NAMESPACE.test(ns))
			findings.push(`${rel(f)}: namespace "${ns}" is not one lowercase word`);
		for (const k of wordKeys(JSON.parse(read(f)))) {
			keysRead++;
			if (
				k
					.split(".")
					.some(
						(s, index) =>
							!LOWER_CAMEL.test(s) &&
							!(
								index === 0 &&
								forestWordNamespace.test(rel(f)) &&
								forestGames.has(s)
							),
					)
			)
				findings.push(`${rel(f)}: key "${ns}.${k}" is not lowerCamel segments`);
			banned(rel(f), "key", `${ns}.${k}`);
		}
	}
}
for (const a of APPS) {
	const A = join(ROOT, "src", a);
	for (const f of walk(join(A, "config"), (n) => n.endsWith(".json"))) {
		const keys = (o) =>
			o && typeof o === "object" && !Array.isArray(o)
				? Object.entries(o).flatMap(([k, v]) => [k, ...keys(v)])
				: Array.isArray(o)
					? o.flatMap(keys)
					: [];
		for (const k of new Set(keys(JSON.parse(read(f))))) {
			if (
				!LOWER_CAMEL.test(k) &&
				!(forestLayout.test(rel(f)) && forestGames.has(k))
			)
				findings.push(`${rel(f)}: config key "${k}" is not lowerCamel`);
			banned(rel(f), "config key", k);
		}
	}
	for (const role of openSourceFiles(ROOT).codeRoles)
		if (role !== "build") classes(join(A, role));
}
// the family's own classes, read when the whole tree is checked
if (!only)
	for (const role of ["views", "styles"])
		classes(join(ROOT, "src/shared", role));

report("names", findings, [
	[
		judged.size,
		"file and folder names",
		"no file under an app or the shared folder",
	],
	[
		BANNED.size,
		"banned words",
		'the glossary holds no table "Words every site shares" with a "Not" column',
	],
	[keysRead, "word keys"],
	[manifestsRead, "icon manifests"],
]);
