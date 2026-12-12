// Does Forest choose its viewport layout through the screen classes?
// Products: cloudforest
// S4.10 covers the app's styles, build and page scripts and media-query tokens.
// The family's components, the shared sheet among them, own their responsive rules for all four sites. Container sizes, height and input queries are independent.
// Literal media queries and direct viewport comparisons are checked. Aliases and assembled strings are not evaluated.
//   node scripts/check/screen-breakpoints.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { openSourceFiles } from "../repository/source-files.mjs";
import { pathExists, ROOT, read, rel, report, walkAppCode } from "./lib.mjs";

const forest = join(ROOT, "src/cloudforest");
const sources = walkAppCode(
	forest,
	(name, path) =>
		/\.(?:css|m?js)$/.test(name) || openSourceFiles(ROOT).isTokenFile(path),
);
sources.push(...[join(forest, "build.mjs")].filter(pathExists));
const findings = [];
const query =
	/\(\s*(?:(?:min-|max-)?(?:device-)?width\s*(?::|[<>=)]|\s*\))|[^(){};]*[<>=]\s*(?:device-)?width\b)/i;
const viewport = String.raw`(?:\binnerWidth|document\.documentElement\.clientWidth|\bvisualViewport\.width)`;
const bound = String.raw`(?:\d+(?:\.\d+)?|[\w$.]+)`;
const comparison = new RegExp(
	viewport +
		"\\s*[<>]=?\\s*" +
		bound +
		"|" +
		bound +
		"\\s*[<>]=?\\s*(?:window\\.)?" +
		viewport,
	"g",
);
const stringsOrComments =
	/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const blank = (text) => text.replace(/[^\n]/g, " ");

for (const path of sources) {
	const css = path.endsWith(".css");
	const raw = read(path);
	const note = (at, message) =>
		findings.push(
			rel(path) + ":" + raw.slice(0, at).split("\n").length + " " + message,
		);
	if (!css) {
		// Look inside quoted values for media conditions, then blank them before looking for executable comparisons.
		const code = raw.replace(stringsOrComments, (part, at) => {
			if (!part.startsWith("/") && query.test(part))
				note(at, "selects a layout by viewport width");
			return blank(part);
		});
		for (const match of code.matchAll(comparison))
			note(match.index, "compares the viewport to a width bound");
		continue;
	}
	const code = raw.replace(/\/\*[\s\S]*?\*\//g, blank);
	const scopes = [];
	let start = 0;
	for (const match of code.matchAll(/[{};]/g)) {
		const prelude = code.slice(start, match.index).trimStart();
		const at = match.index - prelude.length;
		if (match[0] === "{") {
			if (/^@media\b/i.test(prelude) && query.test(prelude))
				note(at, "selects a layout by viewport width");
			if (
				scopes.includes(true) &&
				!prelude.startsWith("@") &&
				/:root\b/.test(prelude)
			) {
				note(at, "selects :root inside @scope; select the scope itself");
			}
			scopes.push(/^@scope\b/i.test(prelude));
		} else if (match[0] === "}") scopes.pop();
		start = match.index + 1;
	}
}
report("screen-breakpoints", findings, [
	[
		sources.length,
		"styles, scripts and token files",
		"the screen class needs a reader",
	],
]);
