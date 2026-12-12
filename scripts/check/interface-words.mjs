// Check authored pages, templates, scripts and styles for interface words outside the locale files.
// Reads source without building or starting a browser. The state check follows values rendered at runtime.
//   node scripts/check/interface-words.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { APPS, ROOT, only, read, rel, report, walk } from "./lib.mjs";
import {
	contentAttributes,
	findSourceWords,
} from "./interface-words/source.mjs";

const SOURCE = /\.(?:m?js|html|css)$/;
const DRAWING = /\/(?:assets\/drawings|components)\/.*\.svg$/;
const filesUnder = (folder) =>
	walk(
		join(ROOT, folder),
		(name, path) => SOURCE.test(name) || DRAWING.test(path),
	);
const sharedSources = [...filesUnder("src/shared")];
const apps = APPS.flatMap((site) => filesUnder("src/" + site));
const build = filesUnder("scripts/build");
const sources = [...sharedSources, ...apps, ...build].map((path) => ({
	file: rel(path),
	text: read(path),
}));
const attributes = contentAttributes(
	sources.filter(({ file }) => file.endsWith(".css")).map(({ text }) => text),
);
const findings = sources.flatMap(({ file, text }) =>
	findSourceWords(file, text, attributes),
);
if (only && !APPS.length) findings.push(only + ": unknown site");
report("interface-words", findings, [
	[
		sharedSources.length,
		"shared sources",
		"the family owns shared interface words",
	],
	[apps.length, "site sources", "the check must read a site"],
	[build.length, "build sources"],
]);
