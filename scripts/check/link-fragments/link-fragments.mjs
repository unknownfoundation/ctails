// AWS source links use page-level destinations and keep section fragments out of the public addresses.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { isAwsHost } from "../../../src/shared/sources/source-addresses.mjs";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const CHECK = "link-fragments";
const WEB_ADDRESS = /^(?:https?:)?\/\//i;

const hasAwsFragment = (href) => {
	if (!(href.includes("#") && WEB_ADDRESS.test(href.trim()))) return false;

	const base = "https://family.invalid";

	return URL.canParse(href, base) && isAwsHost(new URL(href, base).hostname);
};

export const runLinkFragments = (context) => {
	const {
		findBuiltDocuments,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
	} = context;
	const findings = [];
	const files = findBuiltDocuments(findings);
	let linksRead = 0;
	for (const file of files) {
		for (const node of listMarkupNodes(parseHtml(readFileText(file)))) {
			if (
				(node.name !== "a" && node.name !== "area") ||
				!Object.hasOwn(node.attributes, "href")
			)
				continue;
			linksRead++;
			const { href } = node.attributes;
			if (hasAwsFragment(href))
				findings.push(
					`${resolveRelativePath(file)}:${node.line}: AWS link has a fragment: ${href}`,
				);
		}
	}

	return buildCheckReport(CHECK, findings, [
		[files.length, "built pages", "build the sites first"],
		[linksRead, "links"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runLinkFragments(context));
}
