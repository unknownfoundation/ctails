// Plant product crossings beside lawful shared resources to prove the boundary.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { checkDomains } from "../../../../check/domains/domains.mjs";
import { formatCheckSummary } from "../../../../shared/repository/command-metadata.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";

const buildTree = (changes = {}) => ({
	"src/soup/x.mjs": "// soup\nexport const a = 1;\n",
	"src/balloon/x.mjs": "// balloon\nexport const b = 1;\n",
	"dist/soup/index.html":
		'<link rel="stylesheet" href="soup.css"><a href="../balloon/index.html">go</a>',
	...changes,
});

const check = (entries) => {
	const paths = Object.entries(entries).map(([path, text]) => ({
		path,
		text,
		file: "/example/" + path,
	}));
	const products = [
		...new Set(
			paths
				.filter(({ path }) => path.startsWith("src/"))
				.map(({ path }) => path.split("/")[1]),
		),
	].sort(calculateTextOrder);
	const scopes = products.map((product) => ({
		product,
		files: paths.filter(({ path }) =>
			["src/", "data/"].some((folder) =>
				path.startsWith(folder + product + "/"),
			),
		),
		pages: paths.filter(({ path }) => path.startsWith("dist/" + product + "/")),
	}));
	const report = checkDomains(scopes, {
		discoveredProducts: products,
		distribution: "/example/dist",
		buildCheckReport: (rule, findings, reads) =>
			formatCheckSummary(rule, findings, { reads }),
	});
	return { ...report, last: report.lines.at(-1) };
};

describe("domains check", () => {
	const page = "dist/soup/index.html";
	const card = '<a href="../balloon/card.html">Card</a>';
	const checkResource = (resource) =>
		check(
			buildTree({
				[page]: card + `<script src="${resource}"></script>`,
			}),
		);
	const sibling = "../balloon/card.js";

	it("finds resource crossings in single-quoted markup, CSS URLs and srcset", () => {
		const result = check(
			buildTree({
				[page]: [
					"<script src='../balloon/card.js'></script>",
					'<img srcset="../balloon/card.png 1x, ../shared/mark.png 2x">',
					"<style>p { background: url(../balloon/paint.svg); }</style>",
					"<!-- <script src='../balloon/ignored.js'></script> -->",
					card,
				].join("\n"),
			}),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			"domains: dist/soup/index.html: loads ../balloon/card.js, outside its product and shared resources",
			"domains: dist/soup/index.html: loads ../balloon/card.png, outside its product and shared resources",
			"domains: dist/soup/index.html: loads ../balloon/paint.svg, outside its product and shared resources",
			"domains: 2 files read, 1 built pages read, 3 findings",
		]);
	});

	it("allows shared resources by relative and root-relative addresses and refuses an unowned root asset", () => {
		const markup =
			'<link href="../shared/styles.css"><img src="/shared/mark.png">';
		assert.equal(check(buildTree({ [page]: markup })).code, 0);
		const result = check(
			buildTree({ [page]: markup + '<script src="/other.js"></script>' }),
		);
		assert.deepEqual(result.lines, [
			"domains: dist/soup/index.html: loads /other.js, outside its product and shared resources",
			"domains: 2 files read, 1 built pages read, 1 finding",
		]);
	});

	it("reports paths into another site's authored or data tree", () => {
		const result = check(
			buildTree({
				"src/soup/x.mjs": 'const source = "src/apps/balloon/example.mjs";',
				"data/soup/part.json": '{"value":"data/balloon/record.json"}',
			}),
		);
		assert.deepEqual(result.lines, [
			"domains: data/soup/part.json:1: reaches balloon",
			"domains: src/soup/x.mjs:1: reaches balloon",
			"domains: 3 files read, 1 built pages read, 2 findings",
		]);
	});

	it("allows a sibling card link while rejecting a resource loaded from the same sibling", () => {
		const planted = checkResource(sibling);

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

	it("allows sibling navigation and a local script", () => {
		const lawful = checkResource("card.js");

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"domains: 2 files read, 1 built pages read, 0 findings",
			),
		);
	});

	it("ends green where each app keeps to its folder, naming the files and built pages read", () => {
		const result = check(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"domains: 2 files read, 1 built pages read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no app file and no built page", () => {
		const result = check({});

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
		const result = check(
			buildTree({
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
		const root = buildTree({
			"src/soup/x.mjs": `const page = \`../balloon/\${area}/\${id}/index.html\`;\nconst asset = \`../balloon/\${area}/x.js\`;\n`,
		});

		assert.deepEqual(check(root).lines.slice(0, -1), [
			"domains: src/soup/x.mjs:2: reaches balloon",
		]);
	});

	it("finds a built page that loads a file outside its product and shared resources", () => {
		const result = check(
			buildTree({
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
