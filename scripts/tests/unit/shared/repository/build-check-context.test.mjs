import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { CHECK_CONTEXT } from "../../../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../../../shared/repository/build-check-context.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectContext = (
	files,
	{
		args = [],
		aliases = {},
		outside = [],
		temporary = "/separate-scratch",
	} = {},
) => {
	const values = buildCheckValues(files, undefined, { aliases });
	const { root } = values;
	const member = (file) => values.resolveRelativePath(file);
	const realPath = (file) => aliases[member(file)] ?? file;
	return buildCheckContext([...args, "--root=" + root], CHECK_CONTEXT, {
		readSources: () => ({
			...values,
			sources: {
				...values.sources,
				recordRead: () => undefined,
				resolvePhysicalFile: realPath,
			},
		}),
		fileSystem: {
			hasPath: (path) => values.hasPath(path) || outside.includes(path),
			readBytes: (path) => Buffer.from(values.readFileText(path)),
			realPath,
			isFile: (path) => values.sources.exists(realPath(path)),
			listEntries: values.readEntries,
			temporaryFolder: () => temporary,
		},
	});
};

it("recognizes an authored file and its local link but refuses links and paths outside the check root", () => {
	const root = buildCheckValues({}).root;
	const authored = join(root, "src/file.mjs");
	const outside = "/other-tree/src/outside.mjs";
	const localLink = join(root, "src/local.mjs");
	const outsideLink = join(root, "src/external.mjs");
	const aliases = { "src/local.mjs": authored, "src/external.mjs": outside };
	const check = inspectContext(
		{
			"src/file.mjs": "export {};\n",
			"src/local.mjs": "",
			"src/external.mjs": "",
		},
		{ aliases, outside: [outside] },
	);

	assert.equal(check.isLocalPath(authored), true);
	assert.equal(check.isLocalPath(localLink), true);
	assert.equal(check.isLocalPath(outside), false);
	assert.equal(check.isLocalPath(outsideLink), false);
	assert.equal(
		check.isLocalPath(root + "/../other-tree/src/outside.mjs"),
		false,
	);
	assert.deepEqual(check.listCheckFiles(join(root, "src")).sort(), [
		authored,
		localLink,
	]);
});

it("the source walk skips the root report tree and keeps nested authored reports", () => {
	const check = inspectContext({
		".gitignore": "reports/\n!scripts/**/reports/\n!src/**/reports/",
		"README.md": "# Site\n",
		"reports/top.txt": "Generated",
		"reports/frames/frame.png": "Generated",
		"scripts/check.mjs": "export {};",
		"scripts/reports/member.mjs": "export {};",
		"src/example/content/reports/member.md": "# Source report\n",
		"test-results/file.txt": "",
	});
	const files = check
		.listCheckFiles(check.root)
		.map(check.resolveRelativePath)
		.sort(calculateTextOrder);
	assert.deepEqual(files, [
		".gitignore",
		"README.md",
		"scripts/check.mjs",
		"scripts/reports/member.mjs",
		"src/example/content/reports/member.md",
	]);
	assert.equal(check.checkFiles.includes("test-results/file.txt", false), true);
	assert.equal(check.checkFiles.includes("reports/top.txt", false), false);
});

it("finds pages in the selected build and reads the root landing only for the full check", () => {
	const files = {
		"dist/index.html": "<p>Choose</p>",
		"dist/example/index.html": "<p>Read</p>",
		"dist/example/core.js": "export {};",
		"src/other/page.mjs": "export {};",
	};
	const context = inspectContext(files);
	const findings = [];
	assert.deepEqual(
		context.findBuiltDocuments(findings).map(context.resolveRelativePath),
		["dist/example/index.html", "dist/index.html"],
	);
	assert.deepEqual(findings, ["dist/other: no built page (build the site)"]);

	const selected = inspectContext(files, { args: ["example"] });
	const selectedFindings = [];
	assert.deepEqual(
		selected
			.findBuiltDocuments(selectedFindings)
			.map(selected.resolveRelativePath),
		["dist/example/index.html"],
	);
	assert.deepEqual(selectedFindings, []);
});

it("reads product entry scripts and nested code roles while omitting its build entry", () => {
	const context = inspectContext({
		"src/example/page.mjs": "export {};",
		"src/example/build.mjs": "export {};",
		"src/example/features/nested/view.mjs": "export {};",
		"src/example/content/record.mjs": "export {};",
		"src/other/page.mjs": "export {};",
	});
	assert.deepEqual(
		context
			.readProductCodePaths(join(context.root, "src/example"), (name) =>
				name.endsWith(".mjs"),
			)
			.map(context.resolveRelativePath),
		["src/example/features/nested/view.mjs", "src/example/page.mjs"],
	);
});

it("reads a temporary build copy physically when the authored walk ignores its directory", () => {
	const folder = "scripts/copy";
	const source = folder + "/check.mjs";
	const { root } = buildCheckValues({});
	const files = {
		".gitignore": "/" + folder + "/",
		[source]: "export {};",
	};
	const ordinary = inspectContext(files);
	assert.deepEqual(ordinary.listCheckFiles(join(root, folder)), []);
	const copied = inspectContext(files, { temporary: join(root, folder) });
	assert.deepEqual(
		copied.listCheckFiles(join(root, folder)).map(copied.resolveRelativePath),
		[source],
	);
});

it("reads the built-check flags alongside the selected site and root", () => {
	const context = inspectContext(
		{},
		{ args: ["--review-build", "cloudsoup", "--dry"] },
	);

	assert.equal(context.root, buildCheckValues({}).root);
	assert.equal(context.selectedProduct, "cloudsoup");
	assert.deepEqual(context.builtFlags, { dry: true, reviewBuild: true });

	const published = inspectContext({});
	assert.deepEqual(published.builtFlags, { dry: false, reviewBuild: false });
});
