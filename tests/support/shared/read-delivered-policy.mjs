// Reads a delivered page the way a browser holds it to its content policy: each directive's own sources, each inline script by its hash, and each inline event handler, which the policy refuses unless it allows handlers by hash.
import { createHash } from "node:crypto";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";

const HASH_SOURCE = /^'sha256-[A-Za-z0-9+/]+={0,2}'$/;

const EVENT_HANDLER_NAME = /^on[a-z]+$/;

const DATA_BLOCK_TYPE = /^application\/(?:ld\+)?json$/;

const PREVIEW_LENGTH = 40;

const UNSAFE_HASHES = "'unsafe-hashes'";

// A directive allows only the sources its own purpose needs: a stylesheet may carry inline styles and an image a data address, and a script takes neither.
const DIRECTIVE_SOURCES = Object.freeze({
	"default-src": [/^'none'$/],
	"script-src": [/^'self'$/, HASH_SOURCE],
	"style-src": [/^'self'$/, /^'unsafe-inline'$/],
	"img-src": [/^'self'$/, /^data:$/],
	"font-src": [/^'self'$/],
	"connect-src": [/^'self'$/],
	"base-uri": [/^'none'$/],
	"form-action": [/^'self'$/],
});

/** @param {string} text */
const hashText = (text) =>
	`'sha256-${createHash("sha256").update(text).digest("base64")}'`;

/**
 * @param {string} html a delivered page
 * @returns {Map<string, string[]> | null} the directives of the page's one policy, or null when the page has none or several
 */
export const readContentPolicy = (html) => {
	const policies = [...listMarkupNodes(parseHtml(html))].filter(
		(node) =>
			node.name === "meta" &&
			node.attributes?.["http-equiv"] === "Content-Security-Policy",
	);
	if (policies.length !== 1) return null;
	return new Map(
		policies[0].attributes.content.split("; ").map((directive) => {
			const [name, ...sources] = directive.split(" ");
			return [name, sources];
		}),
	);
};

/**
 * @param {Map<string, string[]>} directives
 * @returns {string[]} one line per source a directive does not allow, and per directive the policy does not know
 */
export const listDisallowedSources = (directives) => {
	const problems = [];
	for (const [name, sources] of directives) {
		const allowed = DIRECTIVE_SOURCES[name];
		if (!allowed) {
			problems.push(`${name} is no directive the policy knows`);
			continue;
		}
		for (const source of sources)
			if (!allowed.some((pattern) => pattern.test(source)))
				problems.push(`${name} allows ${source}`);
	}
	return problems;
};

/**
 * @param {string} html a delivered page
 * @param {Map<string, string[]>} directives the page's policy
 * @returns {string[]} one line per inline script or event handler the policy would make the browser refuse
 */
export const listRefusedScripts = (html, directives) => {
	const scriptSources = directives.get("script-src") ?? [];
	const refused = [];
	for (const node of listMarkupNodes(parseHtml(html))) {
		if (node.type !== "element") continue;
		if (
			node.name === "script" &&
			!node.attributes.src &&
			!DATA_BLOCK_TYPE.test(node.attributes.type ?? "")
		) {
			const text = node.children.map((child) => child.text).join("");
			if (!scriptSources.includes(hashText(text)))
				refused.push(
					`the inline script ${text.slice(0, PREVIEW_LENGTH)} has no hash in script-src`,
				);
		}
		for (const [name, value] of Object.entries(node.attributes)) {
			if (!EVENT_HANDLER_NAME.test(name)) continue;
			const isAllowed =
				scriptSources.includes(UNSAFE_HASHES) &&
				scriptSources.includes(hashText(value));
			if (!isAllowed)
				refused.push(`the ${name} handler of a ${node.name} is refused`);
		}
	}
	return refused;
};
