// Refuse explicit start alignment on button labels. The address suite measures the applied layout.
// Reads source stylesheets under the shared folder and selected products. It checks literal selectors and
// declarations, including rule lists inside at-rules. Selector escapes and computed values are outside its scan.
//   node scripts/check/action-labels.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { APPS, ROOT, read, rel, report, walk } from "./lib.mjs";

const BUTTON =
	/(?:^|[\s>+~,(])button(?![\w-])|(?<!\\)\.(?:btn|pr|pr-face|choice|choice-text|chip|source-link|cell-press|web-search-mark)(?![\w-])/;
const ATTRIBUTE_SELECTOR = /\[(?:[^\]"']|"[^"]*"|'[^']*')*\]/g;
const START_DECLARATION =
	/(?:^|;)\s*((?:text-align|justify-content|justify-items)\s*:\s*(?:start|left|flex-start|self-start))(?=\s*(?:!important\s*)?(?:;|$))/;
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const findings = [];
const folders = [
	join(ROOT, "src/shared"),
	...APPS.map((app) => join(ROOT, "src", app)),
];
const sheets = folders.flatMap((folder) =>
	walk(folder, (name) => name.endsWith(".css")),
);

for (const file of sheets) {
	const clean = read(file).replace(/\/\*[\s\S]*?\*\//g, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);
	for (const match of clean.matchAll(RULE)) {
		const [, selector, declarations] = match;
		const startDeclaration = START_DECLARATION.exec(declarations)?.[1];
		if (
			!startDeclaration ||
			!BUTTON.test(selector.replace(ATTRIBUTE_SELECTOR, ""))
		)
			continue;
		const line = clean
			.slice(0, match.index + selector.search(/\S/))
			.split("\n").length;
		findings.push(
			`${rel(file)}:${line}: ${selector.trim()} aligns a button label to the start (${startDeclaration})`,
		);
	}
}
report("action-labels", findings, [
	[sheets.length, "stylesheets", "no button styles found"],
]);
