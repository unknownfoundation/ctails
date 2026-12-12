// Mapped documents exist. With two revisions, each changed mapped path also has a changed document.
// The docpaths check: every path of the repository that has a doc has it kept. Its map, docpaths.json beside this
// file, gives each path (a folder ending in `/`, or a file) the one doc that describes it; `<site>` stands for the
// name of an app and `<name>` for one file name without its ending, the same in the path and in its doc, and where
// two entries cover a path the longer one is its own. A reference can name a section of a document or a folder's
// README. With no commits it checks that every document the map names exists
// (a doc that has no placeholder always, one with placeholders for each path of the tree it is the doc of). With
// `--from=<commit> --to=<commit>` it also lists each path that changed between them whose doc did not: a step runs
// it on its own diff, and a path it lists is either followed by its doc or its step says why not. A path no entry
// covers is read and not listed, so the check is blind to a path nobody mapped, to a doc that changed without
// describing the change, and, in the tree, to an entry whose path matches nothing yet; a diff of no path is a finding.
// Its unit is a path (of the tree, or of the diff); a run that reads none ends red.
//
//   node scripts/check/docpaths.mjs [--from=<commit> --to=<commit>] [--root=<folder>]
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { requireGitTree } from "../build/places.mjs";
import { pathExists, ROOT, ALL_APPS, rel, read, walk, report } from "./lib.mjs";

const MAP_FILE = join(dirname(fileURLToPath(import.meta.url)), "docpaths.json");
const PLACEHOLDERS = ["site", "name"];
const argValue = (flag) =>
	process.argv.find((a) => a.startsWith(`${flag}=`))?.slice(flag.length + 1);
const FROM = argValue("--from");
const TO = argValue("--to");

const findings = [];
let pathsRead = 0;
let pathsMapped = 0;
const docsChecked = new Set();

// the map's entries, each as a pattern that matches a path and a doc made from what the pattern matched
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function readEntries() {
	let map;
	try {
		map = JSON.parse(read(MAP_FILE));
	} catch (err) {
		findings.push(`${rel(MAP_FILE)}: the map is not JSON (${err.message})`);
		return [];
	}
	if (
		map === null ||
		typeof map !== "object" ||
		Array.isArray(map) ||
		Object.keys(map).length === 0
	) {
		findings.push(`${rel(MAP_FILE)}: the map holds no entry`);
		return [];
	}
	const entries = [];
	for (const [path, reference] of Object.entries(map)) {
		const doc = typeof reference === "string" ? reference.split("#", 1)[0] : "";
		if (
			!/^(?:docs\/(?:.+\.md|[^/]+\/ui-design-system\.html)|(?:[^/]+\/)*README\.md)$/.test(
				doc,
			) ||
			doc.split("/").some((part) => !part || part === "." || part === "..")
		) {
			findings.push(
				`${rel(MAP_FILE)}: the doc of ${path} must name a guide, design system page or site README`,
			);
			continue;
		}
		const used = new Set([...path.matchAll(/<([^<>]*)>/g)].map((m) => m[1]));
		const docUses = new Set([...doc.matchAll(/<([^<>]*)>/g)].map((m) => m[1]));
		const unknown = [...used, ...docUses].filter(
			(p) => !PLACEHOLDERS.includes(p),
		);
		if (unknown.length) {
			findings.push(
				`${rel(MAP_FILE)}: ${path} uses <${unknown[0]}>, which is neither <site> nor <name>`,
			);
			continue;
		}
		const missing = [...docUses].filter((p) => !used.has(p));
		if (missing.length) {
			findings.push(
				`${rel(MAP_FILE)}: the doc of ${path} uses <${missing[0]}>, which the path does not`,
			);
			continue;
		}
		const source = escapeRegex(path)
			.replace(/<site>/g, `(?<site>${ALL_APPS.map(escapeRegex).join("|")})`)
			.replace(/<name>/g, "(?<name>[^/.]+)");
		entries.push({
			path,
			doc,
			pattern: new RegExp(path.endsWith("/") ? `^${source}` : `^${source}$`),
			placeholders: used.size,
		});
	}
	return entries;
}
const docOf = (entry, groups) =>
	entry.doc.replace(/<(site|name)>/g, (_, p) => groups[p]);

// the entry that covers a path: the longest of those that match it
function entryFor(entries, path) {
	let best = null;
	for (const e of entries)
		if (e.pattern.test(path) && (!best || e.path.length > best.path.length))
			best = e;
	return best;
}

function checkDocExists(doc, because) {
	if (docsChecked.has(doc)) return;
	docsChecked.add(doc);
	if (!pathExists(join(ROOT, doc)))
		findings.push(`${doc}: does not exist, and ${because} names it`);
}

function changedPaths() {
	try {
		requireGitTree(ROOT);
		const out = execFileSync(
			"git",
			[
				"-C",
				ROOT,
				"diff",
				"--relative",
				"--name-only",
				"--no-renames",
				"-z",
				FROM,
				TO,
				"--",
				".",
			],
			{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
		);
		return out.split("\0").filter(Boolean);
	} catch (err) {
		findings.push(
			`git diff ${FROM} ${TO} failed: ${
				String(err.stderr || err.message)
					.trim()
					.split("\n")[0]
			}`,
		);
		return null;
	}
}

const entries = readEntries();
for (const e of entries)
	if (e.placeholders === 0) checkDocExists(e.doc, e.path);

if ((FROM === undefined) !== (TO === undefined)) {
	findings.push("--from and --to come together: give both commits or neither");
} else if (FROM === undefined) {
	// the tree: each path that has an entry has its doc
	for (const file of walk(ROOT).map(rel)) {
		pathsRead++;
		const e = entryFor(entries, file);
		if (!e) continue;
		pathsMapped++;
		checkDocExists(docOf(e, e.pattern.exec(file).groups ?? {}), e.path);
	}
	if (entries.length && pathsMapped === 0)
		findings.push("no path of the tree is covered by an entry of the map");
} else {
	const changed = changedPaths();
	if (changed) {
		if (changed.length === 0) findings.push(`${FROM}..${TO} changes no path`);
		const changedSet = new Set(changed);
		for (const file of changed) {
			pathsRead++;
			const e = entryFor(entries, file);
			if (!e) continue;
			pathsMapped++;
			const doc = docOf(e, e.pattern.exec(file).groups ?? {});
			checkDocExists(doc, e.path);
			if (!changedSet.has(doc))
				findings.push(`${file}: changed, and its doc ${doc} did not`);
		}
	}
}

report("docpaths", findings, [
	[pathsRead, "paths", "the tree, or the diff, holds no path"],
	[entries.length, "map entries"],
	[pathsMapped, "mapped paths"],
	[docsChecked.size, "docs"],
]);
