// The family crawler template serves standalone pages and the assembled host.
import { openSourceFiles } from "../repository/source-files.mjs";
import { parse, walk } from "../check/html.mjs";
import { ROOT, readSiteRegistry } from "./places.mjs";

const GENERAL_AGENT = "robots";
const DENY = "noindex, nofollow, noarchive, nosnippet";
const ALLOW = "index, follow";
const HEAD_START = '<head>\n<meta charset="utf-8">\n';
const AGENT_NAME = /^[a-z][a-z\d_-]*$/i;
const CRAWLER_DIRECTIVE =
	/^(?:all|none|(?:no)?(?:index|follow|archive|snippet)|indexifembedded|noimageindex|notranslate|nositelinkssearchbox|nocache|noai|noimageai|max-(?:snippet|image-preview|video-preview):.+|unavailable_after:.+)$/i;

export function readRobotsAgents(root = ROOT) {
	const { robots } = readSiteRegistry(root).FAMILY_ENTRIES;
	const { allowed } = JSON.parse(openSourceFiles(root).read(robots, "utf8"));
	if (
		!Array.isArray(allowed) ||
		allowed.some(
			(agent) => typeof agent !== "string" || !AGENT_NAME.test(agent),
		)
	) {
		throw new Error(robots + " needs a list of crawler names");
	}
	const names = allowed.map((agent) => agent.toLowerCase());
	if (names.includes(GENERAL_AGENT) || new Set(names).size !== names.length) {
		throw new Error(robots + " needs distinct crawler names other than robots");
	}
	return Object.freeze(allowed);
}

function renderRobotsMeta(agents) {
	return [[GENERAL_AGENT, DENY], ...agents.map((agent) => [agent, ALLOW])]
		.map(([name, content]) => `<meta name="${name}" content="${content}">\n`)
		.join("");
}

export function hasRobotsTemplate(html, { metas, agents }) {
	const head = metas[0]?.parent;
	if (head?.name !== "head" || !metas.every((meta) => meta.parent === head)) {
		return false;
	}
	const firstLine = head.line - 1;
	const lines = html.split("\n").slice(firstLine, head.line + 1 + metas.length);
	return lines
		.join("\n")
		.concat("\n")
		.endsWith(HEAD_START + renderRobotsMeta(agents));
}

export function renderRobotsFile(agents) {
	return [
		"User-agent: *\nDisallow: /\n",
		...agents.map((agent) => `User-agent: ${agent}\nAllow: /\n`),
	].join("\n");
}

export function findRobotsMetas(tree, agents) {
	const names = new Set([
		GENERAL_AGENT,
		...agents.map((name) => name.toLowerCase()),
	]);
	return [...walk(tree)].filter((node) => {
		if (node.name !== "meta" || !node.attributes.name) return false;
		const { name, content = "" } = node.attributes;
		return (
			names.has(name.toLowerCase()) ||
			content
				.split(",")
				.every((directive) => CRAWLER_DIRECTIVE.test(directive.trim()))
		);
	});
}

export function addRobotsMeta(html, agents) {
	if (!html.includes(HEAD_START))
		throw new Error(
			"the crawler template needs a page head with its character encoding",
		);
	if (findRobotsMetas(parse(html), agents).length)
		throw new Error(
			"crawler metadata is already present outside the family template",
		);
	return html.replace(HEAD_START, HEAD_START + renderRobotsMeta(agents));
}
