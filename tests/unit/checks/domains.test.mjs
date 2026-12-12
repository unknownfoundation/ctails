// Unit tests of the domains check (scripts/check/domains.mjs), on made trees. Claims, from its header:
//   1. Two apps that keep to their folders, and a built page that loads only its product or shared files, end green on
//      `N files read, N built pages read, 0 findings`.
//   2. A tree with no app file and no built page ends red with the reason for each unit read 0 times.
//   3. An app's file that names another app's folder is a finding naming the other app.
//   4. A built page that loads a file outside its own dist/ is a finding; a link to another page is no file.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const tree = (changes = {}) =>
	makeTree({
		"src/soup/x.mjs": "// soup\nexport const a = 1;\n",
		"src/balloon/x.mjs": "// balloon\nexport const b = 1;\n",
		"dist/soup/index.html":
			'<link rel="stylesheet" href="soup.css"><a href="../balloon/index.html">go</a>',
		...changes,
	});

describe("domains check", () => {
	after(removeTrees);

	const page = "dist/soup/index.html";
	const card = '<a href="../balloon/card.html">Card</a>';
	const check = (resource) =>
		runCheck(
			"all",
			tree({
				[page]: card + `<script src="${resource}"></script>`,
			}),
			["--check=domains"],
		);
	const sibling = "../balloon/card.js";

	it("N139 allows a sibling card link while rejecting a resource loaded from the same sibling", () => {
		const planted = check(sibling);
		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("domains: dist/")),
			[
				`domains: ${page}: loads ${sibling}, outside its product and shared resources`,
			],
		);
		assert.ok(
			planted.lines.includes(
				"domains: 2 files read, 1 built pages read, 1 finding",
			),
		);
	});

	it("N139 allows sibling navigation and a local script", () => {
		const lawful = check("card.js");
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"domains: 2 files read, 1 built pages read, 0 findings",
			),
		);
	});

	it("ends green where each app keeps to its folder, naming the files and built pages read", () => {
		const result = runCheck("domains", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"domains: 2 files read, 1 built pages read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no app file and no built page", () => {
		const result = runCheck("domains", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"domains: read no files: no app holds a source file",
			),
		);
		assert.ok(
			result.lines.includes(
				"domains: read no built pages: no page under dist/ (build the site)",
			),
		);
	});

	it("finds a file of one app that names the folder of another", () => {
		const result = runCheck(
			"domains",
			tree({
				"src/soup/x.mjs":
					"// soup\nimport { b } from '../../balloon/src/x.mjs';\n",
			}),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes("domains: src/soup/x.mjs:2: reaches balloon"),
		);
	});

	it("reads template addresses, permitting card pages and finding cross-site assets", () => {
		const root = tree({
			"src/soup/x.mjs": `const page = \`../balloon/\${area}/\${id}/index.html\`;\nconst asset = \`../balloon/\${area}/x.js\`;\n`,
		});
		assert.deepEqual(runCheck("domains", root).lines.slice(0, -1), [
			"domains: src/soup/x.mjs:2: reaches balloon",
		]);
	});

	it("finds a built page that loads a file outside its product and shared resources", () => {
		const result = runCheck(
			"domains",
			tree({
				"dist/soup/index.html":
					'<script src="../../../elsewhere/a.js"></script>',
			}),
		);
		assert.ok(
			result.lines.includes(
				"domains: dist/soup/index.html: loads ../../../elsewhere/a.js, outside its product and shared resources",
			),
		);
	});
});
