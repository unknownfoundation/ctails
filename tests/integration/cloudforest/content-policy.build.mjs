// Every built Forest page names what it may load, so the browser refuses a script or resource from outside.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	listDisallowedSources,
	listRefusedScripts,
	readContentPolicy,
} from "../../support/shared/read-delivered-policy.mjs";

const FOREST_DIST = fileURLToPath(
	new URL("../../../dist/cloudforest/", import.meta.url),
);

const pages = readdirSync(FOREST_DIST).filter((name) => name.endsWith(".html"));

describe("The built Forest pages", () => {
	it("include the index and a rules page for each game", () => {
		assert.ok(pages.includes("index.html"));
		for (const game of ["last-card", "ladder", "collect", "flash"])
			assert.ok(pages.includes(`rules-${game}.html`), game);
	});
	for (const page of pages) {
		const html = readFileSync(join(FOREST_DIST, page), "utf8");
		it(`${page} carries one content policy that allows only its own host, and the browser refuses none of its scripts or handlers`, () => {
			const directives = readContentPolicy(html);
			assert.ok(directives, "one content policy");
			assert.deepEqual(directives.get("default-src"), ["'none'"]);
			assert.deepEqual(listDisallowedSources(directives), []);
			assert.deepEqual(listRefusedScripts(html, directives), []);
		});
	}
});
