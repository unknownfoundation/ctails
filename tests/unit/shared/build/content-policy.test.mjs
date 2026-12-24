import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { it } from "node:test";
import { renderPageWithContentPolicy } from "../../../../src/shared/build/content-policy.mjs";

const META_HTTP_EQUIV_CONTENT_PATTERN =
	/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;

const NEEDS_PAGE_HEAD_CHARACTER_PATTERN =
	/needs a page head with its character encoding/;

const DEFAULT_SRC_NONE_PATTERN = /^default-src 'none'; /;

const HTTPS_PATTERN = /https?:|\*/;

const SCRIPT_SRC_SELF_PATTERN = /script-src 'self'(?:;|$)/;

const HEAD = '<head>\n<meta charset="utf-8">\n';

const readPolicy = (html) => META_HTTP_EQUIV_CONTENT_PATTERN.exec(html)[1];

const hashOf = (text) =>
	`'sha256-${createHash("sha256").update(text).digest("base64")}'`;

it("allows only the own host and names each inline script by its hash", () => {
	const script = "document.documentElement.className = 'script-ready';";
	const policy = readPolicy(
		renderPageWithContentPolicy(
			`${HEAD}<script>${script}</script><script src="a.js"></script></head>`,
		),
	);
	assert.match(policy, DEFAULT_SRC_NONE_PATTERN);
	assert.match(
		policy,
		new RegExp(
			`script-src 'self' ${hashOf(script).replace(/[+/]/g, "\\$&")}(?:;|$)`,
		),
	);
	assert.doesNotMatch(policy, HTTPS_PATTERN);
});

it("needs no allowance for a data block, which is never run", () => {
	const policy = readPolicy(
		renderPageWithContentPolicy(
			`${HEAD}<script type="application/json" id="words">{"a": 1}</script></head>`,
		),
	);
	assert.match(policy, SCRIPT_SRC_SELF_PATTERN);
});

it("keeps the family head first and puts the policy right after the encoding", () => {
	const html = renderPageWithContentPolicy(`${HEAD}<title>x</title></head>`);
	assert.ok(
		html.startsWith(
			`${HEAD}<meta http-equiv="Content-Security-Policy" content="`,
		),
	);
});

it("refuses a page whose head has no encoding to anchor the policy", () => {
	assert.throws(
		() => renderPageWithContentPolicy("<head></head>"),
		new RegExp(NEEDS_PAGE_HEAD_CHARACTER_PATTERN),
	);
});
