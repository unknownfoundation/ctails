// Every name a module of Cloud Soup's lib/ exports is imported by another file of the site or by its unit tests: an
// export nobody imports drifts unseen.
import {
	listSourceNames,
	listSourceEntries,
	resolveSourcePath,
} from "../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("../../../src/cloudsoup/", import.meta.url));
const LIB = join(APP, "lib");
const TESTS = fileURLToPath(new URL("./", import.meta.url));
const CODE_FOLDERS = ["pages", "components", "consts", "features", "lib"];
const EXPORT_LIST = /^export \{([^}]*)\}/m;
const IMPORT = /import \{([^}]*)\} from '([^']+)'/g;
// a module taken whole (`import * as adapter`), then read by destructuring or by member
const NAMESPACE = /import \* as (\w+) from '[^']+'/g;
const destructured = (name) =>
	new RegExp(`const \\{([^}]*)\\} = ${name};`, "g");
const member = (name) => new RegExp(`\\b${name}\\.(\\w+)`, "g");

function walk(folder) {
	return listSourceEntries(folder).flatMap((entry) => {
		const { name } = entry;
		const path = join(folder, name);
		return entry.isDirectory()
			? walk(path)
			: /\.m?js$/.test(name)
				? [path]
				: [];
	});
}

describe("the exports of lib/", () => {
	it("are each imported by a file of the site or a unit test", () => {
		const files = [
			...CODE_FOLDERS.flatMap((folder) => walk(join(APP, folder))),
			join(APP, "pages/render-pages.mjs"),
			...walk(TESTS),
		];
		const imported = new Set();
		for (const file of files) {
			const text = readFileSync(resolveSourcePath(file), "utf8");
			for (const [, names] of text.matchAll(IMPORT))
				for (const name of names.split(","))
					imported.add(name.trim().split(/\s+as\s+/)[0]);
			for (const [, namespace] of text.matchAll(NAMESPACE)) {
				for (const [, names] of text.matchAll(destructured(namespace)))
					for (const name of names.split(",")) imported.add(name.trim());
				for (const [, name] of text.matchAll(member(namespace)))
					imported.add(name);
			}
		}
		const unused = [];
		for (const name of listSourceNames(LIB).filter((n) => n.endsWith(".mjs"))) {
			const list = readFileSync(
				resolveSourcePath(join(LIB, name)),
				"utf8",
			).match(EXPORT_LIST);
			if (!list) continue;
			for (const exported of list[1]
				.split(",")
				.map((x) => x.trim())
				.filter(Boolean))
				if (!imported.has(exported)) unused.push(`${name}: ${exported}`);
		}
		assert.deepEqual(unused, []);
	});

	it("write Cloud Sunset's page once, for every file that uses them", () => {
		const files = [
			...CODE_FOLDERS.flatMap((folder) => walk(join(APP, folder))),
			join(APP, "pages/render-pages.mjs"),
		];
		const count = (pattern) =>
			files.flatMap((file) =>
				[
					...readFileSync(resolveSourcePath(file), "utf8").matchAll(pattern),
				].map(() => file),
			);
		assert.equal(
			count(/cloudsunset\/\$\{PAGE_FILE\}|['`]cloudsunset\/index\.html['`]/g)
				.length,
			1,
		);
	});
});
