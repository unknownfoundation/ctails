// Every delivered page names what it may load: its own host and nothing else, so a script or a resource from outside is refused by the browser itself.
import { createHash } from "node:crypto";
import { HEAD_START } from "./page-head.mjs";

const inlineScript = /<script([^>]*)>([\s\S]*?)<\/script>/g;

const dataBlock = /\btype="application\/(?:ld\+)?json"/;

const hasAddress = /\bsrc=/;

// A page's inline executable scripts are allowed by the hash of their text; a data block is never run and needs no allowance.
/** @param {string} html @returns {string[]} */
const listInlineScriptHashes = (html) =>
	[...html.matchAll(inlineScript)]
		.filter(
			([, attributes]) =>
				!(hasAddress.test(attributes) || dataBlock.test(attributes)),
		)
		.map(
			([, , text]) =>
				`'sha256-${createHash("sha256").update(text).digest("base64")}'`,
		);

/** @param {string} html @returns {string} */
const buildContentPolicy = (html) =>
	[
		"default-src 'none'",
		`script-src ${["'self'", ...new Set(listInlineScriptHashes(html))].join(" ")}`,
		// The pages carry their own style elements and style attributes, which a hash cannot name.
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data:",
		"font-src 'self'",
		"connect-src 'self'",
		"base-uri 'none'",
		"form-action 'self'",
	].join("; ");

/** @param {string} html @returns {string} */
export const renderPageWithContentPolicy = (html) => {
	if (!html.includes(HEAD_START))
		throw new Error(
			"the content policy needs a page head with its character encoding",
		);
	return html.replace(
		HEAD_START,
		`${HEAD_START}<meta http-equiv="Content-Security-Policy" content="${buildContentPolicy(html)}">\n`,
	);
};
