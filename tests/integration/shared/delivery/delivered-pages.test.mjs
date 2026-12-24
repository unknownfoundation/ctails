import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { SITES } from "../../../../src/sites.mjs";
import {
	listDisallowedSources,
	listRefusedScripts,
	readContentPolicy,
} from "../../../support/shared/read-delivered-policy.mjs";

const SRC_PATTERN = /\bsrc="([^"]*)"/;

const DIST = fileURLToPath(new URL("../../../../dist/", import.meta.url));

const FINGERPRINTED_SCRIPT = /\.[0-9a-f]{16}\.js$/;

const SCRIPT_TAG = /<script([^>]*)>([\s\S]*?)<\/script>/g;

const listFiles = (folder) =>
	readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory()
			? listFiles(join(folder, entry.name))
			: [join(folder, entry.name)],
	);

const listPages = (product) =>
	listFiles(join(DIST, product)).filter((file) => file.endsWith(".html"));

for (const product of Object.keys(SITES)) {
	describe(`${product} delivered pages`, () => {
		it("name what they may load: the own host and nothing else, and the browser refuses none of their scripts or handlers", () => {
			const pages = listPages(product);
			assert.ok(pages.length > 0, "the build holds pages");
			for (const page of pages) {
				const html = readFileSync(page, "utf8");
				const directives = readContentPolicy(html);
				assert.ok(directives, `${page} carries exactly one content policy`);
				assert.deepEqual(listDisallowedSources(directives), [], page);
				assert.deepEqual(directives.get("default-src"), ["'none'"], page);
				assert.deepEqual(listRefusedScripts(html, directives), [], page);
			}
		});

		it("address every script with its content fingerprint", () => {
			for (const file of listFiles(join(DIST, product)).filter((path) =>
				path.endsWith(".js"),
			))
				assert.match(
					file,
					FINGERPRINTED_SCRIPT,
					`${file} is delivered without a fingerprint`,
				);
			for (const page of listPages(product)) {
				const html = readFileSync(page, "utf8");
				for (const [, attributes] of html.matchAll(SCRIPT_TAG)) {
					const address = SRC_PATTERN.exec(attributes)?.[1];
					if (address)
						assert.match(
							address,
							FINGERPRINTED_SCRIPT,
							`${page} loads ${address}`,
						);
				}
			}
		});
	});
}
