// The family crawler template serves standalone pages and the assembled host.
import { buildSourceFileReader, ROOT } from "./source-files.mjs";
import { readSourceRecord } from "./source-record.mjs";
import { parseHtml, listMarkupNodes } from "./html.mjs";
import { readSiteRegistry } from "./places.mjs";

const GENERAL_AGENT = "robots";
const DENY = "noindex, nofollow, noarchive, nosnippet";
const ALLOW = "index, follow";
export const HEAD_START = '<head>\n<meta charset="utf-8">\n';
const agentName = /^[a-z][a-z\d_-]*$/i;
const crawlerDirective =
	/^(?:all|none|(?:no)?(?:index|follow|archive|snippet)|indexifembedded|noimageindex|notranslate|nositelinkssearchbox|nocache|noai|noimageai|max-(?:snippet|image-preview|video-preview):.+|unavailable_after:.+)$/i;

export const readRobotsAgents = (root = ROOT) => {
	const { robots } = readSiteRegistry(root).FAMILY_ENTRIES;
	const { allowed } = readSourceRecord(
		buildSourceFileReader(root).read(robots, "utf8"),
	);

	if (
		!Array.isArray(allowed) ||
		allowed.some((agent) => typeof agent !== "string" || !agentName.test(agent))
	) {
		throw new Error(`${robots} needs a list of crawler names`);
	}

	const names = allowed.map((agent) => agent.toLowerCase());

	if (names.includes(GENERAL_AGENT) || new Set(names).size !== names.length) {
		throw new Error(`${robots} needs distinct crawler names other than robots`);
	}

	return Object.freeze(allowed);
};

export const renderRobotsMetadata = (agents) => {
	return [[GENERAL_AGENT, DENY], ...agents.map((agent) => [agent, ALLOW])]
		.map(([name, content]) => `<meta name="${name}" content="${content}">\n`)
		.join("");
};

export const findRobotsMetadata = (tree, agents) => {
	const names = new Set([
		GENERAL_AGENT,
		...agents.map((name) => name.toLowerCase()),
	]);

	return [...listMarkupNodes(tree)].filter((node) => {
		if (node.name !== "meta" || !node.attributes.name) return false;

		const { name, content = "" } = node.attributes;

		return (
			names.has(name.toLowerCase()) ||
			content
				.split(",")
				.every((directive) => crawlerDirective.test(directive.trim()))
		);
	});
};

export const renderPageWithRobotsMetadata = (html, agents) => {
	if (!html.includes(HEAD_START))
		throw new Error(
			"the crawler template needs a page head with its character encoding",
		);
	if (findRobotsMetadata(parseHtml(html), agents).length)
		throw new Error(
			"crawler metadata is already present outside the family template",
		);

	return html.replace(HEAD_START, HEAD_START + renderRobotsMetadata(agents));
};
