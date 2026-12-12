// Equivalent forms: a browser, build-only or script module; an unimported module is still authored.
// The journal page is a classic delivered script, not a module.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

after(removeTrees);

it("refuses an imported extensionless module, without refusing JSON imports", () => {
	const target = "src/cloudsoup/build/search-index";
	for (const extension of ["", ".mjs"]) {
		const root = makeTree({
			"scripts/build/index.mjs": `import '../../${target}${extension}'; import settings from '../../package.json' with { type: 'json' };`,
			[target + extension]: "export const index = 1;",
			"package.json": { name: "fixture" },
		});
		const result = runCheck("module-extensions", root);
		assert.equal(
			result.code,
			Number(!extension),
			result.lines.join("\n") + result.stderr,
		);
		if (!extension)
			assert.match(result.lines.join("\n"), /search-index.*use \.mjs/);
	}
});

for (const module of [
	"src/cloudsoup/build/search-index",
	"src/cloudsoup/reference-page",
	"scripts/build/index",
	"scripts/retained",
]) {
	it("requires the module extension for " + module, () => {
		for (const extension of ["js", "mjs"]) {
			const path = module + "." + extension;
			const root = makeTree({
				[path]: 'export const name = "index";',
				"scripts/changes/journal-page.js": 'document.title = "Journal";',
			});
			const result = runCheck("all", root, ["--check=module-extensions"]);
			assert.equal(
				result.code,
				Number(extension === "js"),
				result.lines.join("\n") + result.stderr,
			);
			if (extension === "js")
				assert.ok(
					result.lines.some(
						(line) => line.includes(path) && line.includes("use .mjs"),
					),
				);
			else
				assert.ok(
					result.lines.some(
						(line) =>
							line.includes("module-extensions:") &&
							line.includes("0 findings"),
					),
				);
		}
	});
}
