// Links on built pages lead to AWS pages without a fragment.
// The family contract covers anchor and area hrefs in built HTML. The markup reader skips comments and script text.
//   node scripts/check/link-fragments.mjs [<site>] [--root=<folder>]
import { resolveSourcePageAddress } from "../../src/shared/lib/source-addresses.mjs";
import { parse, walk } from "./html.mjs";
import { findBuiltDocuments, read, rel, report } from "./lib.mjs";

const CHECK = "link-fragments";
const findings = [];
const files = findBuiltDocuments(findings);
let linksRead = 0;

for (const file of files) {
	for (const node of walk(parse(read(file)))) {
		if (
			(node.name !== "a" && node.name !== "area") ||
			!Object.hasOwn(node.attributes, "href")
		)
			continue;
		linksRead++;
		const { href } = node.attributes;
		if (href !== resolveSourcePageAddress(href))
			findings.push(
				`${rel(file)}:${node.line}: AWS link has a fragment: ${href}`,
			);
	}
}

report(CHECK, findings, [
	[files.length, "built pages", "build the sites first"],
	[linksRead, "links"],
]);
