// Keep source-link padding and gaps in the family component so every product uses the same chip spacing.
// Reads literal product CSS declarations and selectors. Comments and quoted strings are omitted.
// Only explicit family classes in selector subjects are checked. Escaped names, indirect selectors,
// nesting through &, and changes to shared tokens are outside this scan.
//   node scripts/check/source-link-spacing.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { APPS, ROOT, read, rel, report, walk } from "./lib.mjs";

const CSS_TEXT =
	/\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION = /(?:^|;)\s*([\w-]+)\s*:/g;
const SPACING_OVERRIDE = "--source-link-spacing";
const SPACING_PROPERTY =
	/^(?:padding(?:-(?:top|right|bottom|left|(?:block|inline)(?:-start|-end)?))?|(?:grid-)?(?:row-|column-)?gap)$/i;
const SOURCE_CLASS =
	/(?<!\\)\.(?:source-link|source-links|source-links-compact|section-source|section-source-links)(?![\w-])/;
const ATTRIBUTE_SELECTOR = /\[[^\]]*\]/g;
const SELECTOR_FUNCTION = /:([\w-]+)\(([^()]*)\)/g;
const SELECTOR_COMBINATOR = /[\s>+~]+/;

function selectsSourceLink(selector) {
	let subjects = selector.replace(ATTRIBUTE_SELECTOR, "*");
	// Reduce each functional pseudo-class from the inside out. Only :is() and :where() can supply a positive subject.
	while (subjects.includes("(")) {
		const reduced = subjects.replace(SELECTOR_FUNCTION, (_, name, branches) =>
			/^(?:is|where)$/i.test(name) && selectsSourceLink(branches)
				? ".source-link"
				: "*",
		);
		if (reduced === subjects) break;
		subjects = reduced;
	}
	return subjects
		.split(",")
		.some((branch) =>
			SOURCE_CLASS.test(branch.trim().split(SELECTOR_COMBINATOR).at(-1)),
		);
}

const sheets = APPS.flatMap((app) =>
	walk(join(ROOT, "src", app), (name) => name.endsWith(".css")),
);
const findings = [];
for (const file of sheets) {
	const css = read(file).replace(CSS_TEXT, (match) =>
		match.replace(/[^\n]/g, " "),
	);
	for (const match of css.matchAll(RULE)) {
		const [, selector, body] = match;
		const selectsSource = selectsSourceLink(selector);
		for (const declaration of body.matchAll(DECLARATION)) {
			const [text, property] = declaration;
			if (
				property !== SPACING_OVERRIDE &&
				!(selectsSource && SPACING_PROPERTY.test(property))
			)
				continue;
			const offset =
				match.index +
				selector.length +
				1 +
				declaration.index +
				text.indexOf(property);
			const line = css.slice(0, offset).split("\n").length;
			findings.push(
				`${rel(file)}:${line}: ${property} belongs to the family source-link component`,
			);
		}
	}
}

report("source-link-spacing", findings, [
	[sheets.length, "stylesheets", "no product stylesheets found"],
]);
