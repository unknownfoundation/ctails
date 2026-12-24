// The reading the delivered-pages test judges every page by must itself report what a browser would refuse.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import {
	listDisallowedSources,
	listRefusedScripts,
	readContentPolicy,
} from "../../../support/shared/read-delivered-policy.mjs";

const hashOf = (text) =>
	`'sha256-${createHash("sha256").update(text).digest("base64")}'`;

const buildPage = (policy, body = "") =>
	`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">${body}</head><body></body></html>`;

const PLAIN_POLICY =
	"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'";

describe("The delivered-policy reading", () => {
	it("accepts the unsafe-inline style source and the data image source where they belong", () => {
		const directives = readContentPolicy(buildPage(PLAIN_POLICY));
		assert.deepEqual(listDisallowedSources(directives), []);
	});

	it("reports a script-src that allows unsafe-inline", () => {
		const directives = readContentPolicy(
			buildPage(
				PLAIN_POLICY.replace(
					"script-src 'self'",
					"script-src 'self' 'unsafe-inline'",
				),
			),
		);
		assert.deepEqual(listDisallowedSources(directives), [
			"script-src allows 'unsafe-inline'",
		]);
	});

	it("reports a data address in a directive other than the images", () => {
		const directives = readContentPolicy(
			buildPage(
				PLAIN_POLICY.replace("font-src 'self'", "font-src 'self' data:"),
			),
		);
		assert.deepEqual(listDisallowedSources(directives), [
			"font-src allows data:",
		]);
	});

	it("reports a source from another host and a directive it does not know", () => {
		const directives = readContentPolicy(
			buildPage(`${PLAIN_POLICY}; frame-src https://example.org`),
		);
		assert.deepEqual(listDisallowedSources(directives), [
			"frame-src is no directive the policy knows",
		]);
		const outside = readContentPolicy(
			buildPage(
				PLAIN_POLICY.replace(
					"script-src 'self'",
					"script-src 'self' https://example.org",
				),
			),
		);
		assert.deepEqual(listDisallowedSources(outside), [
			"script-src allows https://example.org",
		]);
	});

	it("finds no policy on a page without one and none on a page with two", () => {
		assert.equal(readContentPolicy("<html><head></head></html>"), null);
		const two = buildPage(PLAIN_POLICY).replace(
			"</head>",
			`<meta http-equiv="Content-Security-Policy" content="${PLAIN_POLICY}"></head>`,
		);
		assert.equal(readContentPolicy(two), null);
	});

	it("refuses an inline script the policy has no hash for and accepts the one it has", () => {
		const script = "document.documentElement.className = 'script-ready';";
		const named = buildPage(
			PLAIN_POLICY.replace(
				"script-src 'self'",
				`script-src 'self' ${hashOf(script)}`,
			),
			`<script>${script}</script><script src="app.js" defer></script><script type="application/json" id="rules">{}</script>`,
		);
		assert.deepEqual(listRefusedScripts(named, readContentPolicy(named)), []);
		const unnamed = buildPage(PLAIN_POLICY, `<script>${script}</script>`);
		assert.equal(
			listRefusedScripts(unnamed, readContentPolicy(unnamed)).length,
			1,
		);
	});

	it("refuses an inline event handler on a script that loads a file", () => {
		const page = buildPage(
			PLAIN_POLICY,
			`<script src="app.js" defer onerror="document.documentElement.className = 'script-not-ready'"></script>`,
		);
		assert.deepEqual(listRefusedScripts(page, readContentPolicy(page)), [
			"the onerror handler of a script is refused",
		]);
	});

	it("accepts an inline event handler only when the policy allows handlers by their hash", () => {
		const handler = "window.close()";
		const attribute = `<button onclick="${handler}">x</button>`;
		const allowed = buildPage(
			PLAIN_POLICY.replace(
				"script-src 'self'",
				`script-src 'self' 'unsafe-hashes' ${hashOf(handler)}`,
			),
		).replace("<body>", `<body>${attribute}`);
		assert.deepEqual(
			listRefusedScripts(allowed, readContentPolicy(allowed)),
			[],
		);
		const bare = buildPage(PLAIN_POLICY).replace(
			"<body>",
			`<body>${attribute}`,
		);
		assert.deepEqual(listRefusedScripts(bare, readContentPolicy(bare)), [
			"the onclick handler of a button is refused",
		]);
	});
});
