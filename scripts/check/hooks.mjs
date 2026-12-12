// Literal selectors queried by bundled scripts have a single definition.
// The hooks check: in a site's script (the parts its pages/config.mjs lists, the family's among them), a hook the script
// queries (a class, an id or an attribute selector, written whole, passed to $, $$, querySelector, querySelectorAll,
// closest, matches or getElementById) is written in one place: once, where it fills a named element or stands as a
// constant; a hook two places query is a constant of the script's core part. Not counted: an element's name alone
// (`li`, `img`), a part of a selector the script completes ('#' + id), comments, and a constant that holds a bare id
// (`'dim'` may be a class's name as well as an id: only a constant that holds a selector is read as a hook). Its unit is
// a script part; a run that reads none ends red (the hooks found are counted beside).
//
//   node scripts/check/hooks.mjs [<site>] [--root=<folder>]
import { readPageSettings } from "../build/places.mjs";
import { join } from "node:path";
import { pathExists, ROOT, APPS, read, report } from "./lib.mjs";
import { browserScriptSourcePaths } from "../build/browser-bundle.mjs";

const QUERY =
	/(\$\$?|querySelector(?:All)?|closest|matches|getElementById)\(\s*(['"])((?:(?!\2).)+)\2/g;
const CONSTANT =
	/\b(?:const|var|let)\s+[A-Z][A-Z0-9_]*\s*=\s*(['"])((?:(?!\1).)+)\1/g;
const BY_ID = "getElementById";
const ID = /^[a-z][\w-]*$/;
const NAMES_A_HOOK = /[.#[]/;
const UNFINISHED = /(=")$|-$|^#$/; // a part of a selector the script completes
const findings = [];
let partsRead = 0;
let hooksRead = 0;

const isHook = (call, s) =>
	call === BY_ID ? ID.test(s) : NAMES_A_HOOK.test(s) && !UNFINISHED.test(s);

for (const a of APPS) {
	const build = join(ROOT, "src", a, "pages/config.mjs");
	const scripts = pathExists(build) && readPageSettings(build, ROOT).scripts;
	if (!scripts) continue;
	const where = new Map(),
		held = new Map();
	const add = (hook, part) =>
		where.set(hook, [...(where.get(hook) || []), part.split("/").pop()]);
	const texts = browserScriptSourcePaths(ROOT, scripts).map((part) => [
		part,
		read(join(ROOT, part))
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\/\/.*$/gm, ""),
	]);
	partsRead += texts.length;
	for (const [part, text] of texts)
		for (const [, , value] of text.matchAll(CONSTANT))
			if (isHook("", value)) held.set(value, part);
	for (const [part, text] of texts)
		for (const [, call, , hook] of text.matchAll(QUERY))
			if (isHook(call, hook)) add(hook, part);
	hooksRead += where.size;
	// a hook a constant holds, written again as itself
	for (const [hook, part] of held) if (where.has(hook)) add(hook, part);
	for (const [hook, parts] of where)
		if (parts.length > 1)
			findings.push(
				`${a}: the hook "${hook}" is written ${parts.length} times (${[...new Set(parts)].join(", ")}): one constant in the core part`,
			);
}
report("hooks", findings, [
	[partsRead, "script parts", "no pages/config.mjs lists a script part"],
	[hooksRead, "hooks"],
]);
