// The words of a site's interface, read for its build. A key `<namespace>.<thing>[.<part>]` names a word in the
// site's locales/<namespace>.json, or else in the shared family locales/<namespace>.json: a site adds its
// own words to a family's namespace and never redefines one the family holds. A word is a string, or { "one": …,
// "many": … } for a word that counts; a part of a key may name an item of a list (about.foot.lines.0); a key that
// starts with "_" is a note, not a word. A site's lib/locales.mjs calls wordsOf() with its folder and gives its pages
// the front it needs (how it escapes, fills and marks a word).
import { openSourceFiles } from "../repository/source-files.mjs";
import { basename, join } from "node:path";
import { CROSS_PRODUCT_ROOT, readSiteRegistry } from "./places.mjs";

const JSON_ENDING = ".json";
const INDEX = /^\d+$/;
const NOTE = "_";
const ONE = "one";
const MANY = "many";

// Physical file names do not change the namespaces persisted by browser and page words.
export function localeNamespace(file) {
	if (file.endsWith("shared/locales/control.json")) return "common";
	if (file.endsWith("cloudforest/locales/action.json")) return "act";
	if (file.endsWith("cloudforest/locales/game-description.json"))
		return "gamedescription";
	return basename(file, JSON_ENDING);
}

const read = (dir, root) =>
	Object.fromEntries(
		openSourceFiles(root)
			.list(dir)
			.filter((file) => file.endsWith(JSON_ENDING))
			.map((file) => [
				localeNamespace(file),
				JSON.parse(openSourceFiles(root).read(file, "utf8")),
			]),
	);

const isTree = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isWord = (v) => typeof v === "string" || (isTree(v) && ONE in v);

function at(tree, key) {
	let v = tree;
	for (const part of key.split(".")) {
		if (Array.isArray(v) && INDEX.test(part) && Number(part) < v.length)
			v = v[Number(part)];
		else if (isTree(v) && Object.hasOwn(v, part)) v = v[part];
		else return undefined;
	}
	return isWord(v) ? v : undefined;
}

// a word's form: `many` where it is asked for, or where a count n is given and is not 1 and the word has one
function form(w, n, which) {
	if (typeof w === "string") return w;
	if (
		which === MANY ||
		(which === undefined && n !== undefined && Number(n) !== 1)
	)
		return w[MANY] || w[ONE];
	return w[ONE];
}

// `ownDir` the site's locales/ folder
function wordsOf(ownDir, root) {
	const OWN = read(ownDir, root);
	const SHARED = read(join(CROSS_PRODUCT_ROOT, "locales"));
	const used = new Set();
	const find = (key) => at(OWN, key) ?? at(SHARED, key);
	// every key of the site's own files, with its word, for the build's checks (each shown, no figure typed in)
	const ownWords = () => {
		const out = [];
		const walk = (prefix, tree) => {
			for (const [k, v] of Object.entries(tree)) {
				if (k.startsWith(NOTE)) continue;
				if (isWord(v)) out.push([prefix + k, v]);
				else if (isTree(v)) walk(prefix + k + ".", v);
			}
		};
		walk("", OWN);
		return out;
	};
	// "About this page" and the foot: the family's one text for the four products, read whole
	return { OWN, SHARED, ABOUT: SHARED.about, used, find, ownWords };
}

// a word of the family's own locales by its key, for the family's shared markup (the bar), which no site's front reads
let family;
// the family's word whole (a string, or { one, many }), or its one form
const crossProductWordsTree = (key) => {
	family ??= read(join(CROSS_PRODUCT_ROOT, "locales"));
	return at(family, key);
};
function crossProductWord(key, root) {
	const w =
		root === undefined
			? crossProductWordsTree(key)
			: at(
					read(join(readSiteRegistry(root).FAMILY_FOLDER, "locales"), root),
					key,
				);
	return w === undefined ? undefined : form(w);
}

export { wordsOf, form, crossProductWord };
