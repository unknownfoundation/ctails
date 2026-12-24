import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSourceDeliveryCase } from "../../../../shared/testing/fixtures/browser-source-delivery.mjs";
import { BUILT_EVIDENCE } from "../../../../check/built-evidence/settings.mjs";
import { buildStaticSourceModuleReader } from "../../../../shared/testing/fixtures/source-painter-values.mjs";
import {
	buildSourceModuleReader,
	replaceSourceModuleText,
} from "../../../../shared/testing/fixtures/source-module-values.mjs";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	readAnchors,
	findLinkFaults,
} from "../../../../check/source-links/check-source-link-rules.mjs";
import {
	PAGE,
	SCRIPT,
	EXCEPTIONS,
	approved,
	sourceLinkPolicy,
	sourceLinkReport,
	inspectSourceLinks,
} from "../../../../shared/testing/fixtures/source-link-values.mjs";

const ANCHOR_FINDING_SUMMARY_PATTERN =
	/1 anchors read, 0 source-link exceptions used, 1 finding/;

const expectClean = (result) =>
	assert.equal(result.code, 0, result.lines.join("\n"));

it("accepts the source evidence of a delivered pair", async () => {
	const { inspect } = buildSourceDeliveryCase("cloudballoon");
	expectClean(await inspect({ readModule: buildSourceModuleReader({}) }));
});
const expectFinding = (result, ...parts) => {
	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.ok(
		result.lines.some((line) => parts.every((part) => line.includes(part))),
		result.lines.join("\n"),
	);
};

const painterPlants = {
	cloudballoon: [
		"src/cloudballoon/features/quiz/views/question-markup.mjs",
		'escape: formatHtmlText,\n\t\t\t\t}) +\n\t\t\t\t"</div>"',
		`escape: formatHtmlText,
			}).replace('target="_blank"', 'target="_self"') + "</div>"`,
	],
	cloudforest: [
		"src/cloudforest/features/table/views/board-view.mjs",
		"large: true,\n\t\t});",
		`large: true,
			}).replace('target="_blank"', 'target="_self"');`,
	],
};
const familyPlant = [
	"src/shared/markup/link-target.mjs",
	'target="_blank"',
	'target="_self"',
];
for (const site of [
	"cloudsoup",
	"cloudballoon",
	"cloudforest",
	"cloudsunset",
]) {
	it(
		"the public source-link check refuses a broken painter in " +
			site +
			" from the selected root",
		async () => {
			const { inspect } = buildSourceDeliveryCase(site, {
				includeDeferred: site === "cloudforest",
			});
			const readPainter = (replacements) =>
				site === "cloudsunset"
					? buildStaticSourceModuleReader(site, replacements)
					: buildSourceModuleReader({ replacements });
			expectClean(await inspect({ readModule: readPainter() }));
			const [path, original, replacement] = painterPlants[site] ?? familyPlant;
			const readModule = readPainter({
				[path]: replaceSourceModuleText(path, original, replacement),
			});
			expectFinding(
				await inspect({ readModule }),
				`src/${site}/`,
				"leaves its product without a new tab",
			);
		},
	);
}

it("checks browser links only in contributors to the matching delivery and checks build-only links on the page", async () => {
	const site = "cloudsoup";
	const source = "src/cloudsoup/build-only.mjs";
	const browser = "src/cloudsoup/browser-view.mjs";
	const outside = '<a href="https://example.test/guide">Guide</a>';
	const { files, scripts, inspect } = buildSourceDeliveryCase(site);
	files[scripts.entry] =
		'import "./build-only.mjs"; import "./browser-view.mjs";';
	files[source] = `export const drawStaticLink = () => '${outside}';`;
	files[browser] =
		"export const drawBrowserLink = () => '<a href=\"#main\">Main</a>';";
	const options = { emittedModules: [scripts.entry, browser] };
	expectClean(await inspect(options));
	files[browser] = `export const drawBrowserLink = () => '${outside}';`;
	expectFinding(
		await inspect(options),
		browser,
		"leaves its product without a new tab",
	);
	delete files[browser];
	files[scripts.entry] = 'import "./build-only.mjs";';
	files["dist/cloudsoup/index.html"] += outside;
	expectFinding(
		await inspect({ emittedModules: [scripts.entry] }),
		"dist/cloudsoup/index.html",
		"leaves its product without a new tab",
	);
});

for (const site of ["cloudballoon", "cloudforest"]) {
	it(
		"the check uses disabled search settings in the selected " +
			site +
			" root, physical and symlinked",
		async () => {
			const { root, inspect } = buildSourceDeliveryCase(site, {
				includeDeferred: site === "cloudforest",
			});
			const path = "src/shared/sources/web-search-config.mjs";
			const replacements = {
				[path]: replaceSourceModuleText(
					path,
					"WEB_SEARCH_ENABLED = true",
					"WEB_SEARCH_ENABLED = false",
				),
			};
			for (const selected of [root, `${root}-link`]) {
				const readModule = buildSourceModuleReader({
					replacements,
					recordRoot: (sourceRoot) => assert.equal(sourceRoot, selected),
				});
				expectClean(await inspect({ readModule, resolveRoot: () => selected }));
			}
		},
	);
}

for (const [site, deferred] of [
	["cloudballoon", false],
	["cloudforest", true],
]) {
	it(`refuses a changed assembled ${site} ${deferred ? "deferred" : "main"} bundle`, async () => {
		const { folder, scripts, inspect, readAssemblyAsset, writeAssemblyAsset } =
			buildSourceDeliveryCase(site, {
				assembled: true,
				includeDeferred: deferred,
			});
		expectClean(await inspect());
		const { out } = deferred ? scripts.deferred : scripts;
		const source = readAssemblyAsset(out);
		const changed = `${source}\nexport const changed = true;`;
		assert.notEqual(changed, source);
		writeAssemblyAsset(out, changed);
		expectFinding(
			await inspect(),
			`${folder}/${out}`,
			"differs from its source build",
		);
	});
}

it("reports a missing main import and continues to inspect the deferred graph", async () => {
	const { files, scripts, inspect } = buildSourceDeliveryCase("cloudforest", {
		includeDeferred: true,
	});
	expectClean(await inspect());
	files[scripts.entry] = `import "./missing.mjs";\n${files[scripts.entry]}`;
	files[scripts.deferred.entry] +=
		`\nexport function stray() { return '<a href="https://example.org">Guide</a>'; }`;
	const result = await inspect();
	expectFinding(result, "missing.mjs");
	expectFinding(
		result,
		scripts.deferred.entry,
		"leaves its product without a new tab",
	);
});

for (const linked of [false, true]) {
	it(
		"an assembly refuses a bundle from the other build mode on a " +
			(linked ? "symlinked" : "physical") +
			" source root",
		async () => {
			const {
				root,
				folder,
				scripts,
				reviewBundle,
				inspect,
				readAssemblyAsset,
				writeAssemblyAsset,
				writeInventory,
			} = buildSourceDeliveryCase("cloudballoon", { assembled: true });
			const selected = linked ? `${root}-link` : root;
			const readModule = buildSourceModuleReader({
				recordRoot: (path) => assert.equal(path, selected),
			});
			const options = { readModule, resolveRoot: () => selected };
			assert.notEqual(readAssemblyAsset(scripts.out), reviewBundle);
			expectClean(await inspect(options));
			writeAssemblyAsset(scripts.out, reviewBundle);
			writeInventory();
			expectFinding(
				await inspect(options),
				`${folder}/${scripts.out}`,
				"differs from its source build",
			);
		},
	);
}

it("an assembled deferred bundle requires its build inventory", async () => {
	const { inspect, removeInventory } = buildSourceDeliveryCase("cloudforest", {
		assembled: true,
		includeDeferred: true,
	});
	expectClean(await inspect());
	removeInventory();
	expectFinding(await inspect(), "missing build inventory");
});

for (const [contents, reason] of [
	['{"hashes":[]}', "invalid file hashes"],
	['{"hashes":{"index.html":"unknown"}}', "invalid file hashes"],
	[
		'{"hashes":{},"stale":true}',
		"shared resources may be stale; run the whole build",
	],
	["{", "JSON"],
]) {
	it(`reports an unusable assembly inventory with its cause: ${reason}`, async () => {
		const { inspect, writeAssemblyAsset } = buildSourceDeliveryCase(
			"cloudballoon",
			{
				assembled: true,
			},
		);
		writeAssemblyAsset(BUILT_EVIDENCE.layout.buildInventoryFile, contents);
		expectFinding(await inspect(), "cannot read build inventory", reason);
	});
}

it("reports an unreadable exception ledger and still measures readable anchors", async () => {
	const result = await inspectSourceLinks({ [PAGE]: approved });
	expectFinding(
		result,
		EXCEPTIONS,
		"cannot read exception ledger",
		"missing exception ledger",
	);
	assert.match(result.last, ANCHOR_FINDING_SUMMARY_PATTERN);
});

it("reports the invalid anchor address without skipping another anchor on the page", async () => {
	const result = await sourceLinkReport({
		[PAGE]:
			approved +
			'\n<a href="https://[">Invalid</a>\n<a href="https://example.test/">Guide</a>',
	});
	expectFinding(result, `${PAGE}:2:`, "invalid link address");
	expectFinding(result, `${PAGE}:3:`, "leaves its product without a new tab");
});

it("holds a known answer producer to an observed shared renderer call even for a copied chip", () => {
	const [anchor] = readAnchors(parseHtml(approved));
	const input = {
		site: "cloudballoon",
		page: "cloudballoon/index.html",
		path: SCRIPT,
		kind: "producer",
	};

	assert.ok(
		findLinkFaults({ ...input, anchor }, sourceLinkPolicy).some(
			(fault) => fault.rule === "aws-component",
		),
	);
	assert.deepEqual(
		findLinkFaults(
			{ ...input, anchor: { ...anchor, madeByGroup: true } },
			sourceLinkPolicy,
		),
		[],
	);
});

it("checks the selected assembly even when the app build is clean", async () => {
	const root = {
		[EXCEPTIONS]: [],
		"src/cloudballoon/build/config.mjs": {},
		[PAGE]: approved,
		"assembly/cloudballoon/index.html":
			'<a href="https://example.org/">Guide</a>',
	};
	const result = await inspectSourceLinks(root, {
		args: ["cloudballoon", "--assembled=assembly"],
	});

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some((line) =>
			line.includes("assembly/cloudballoon/index.html:1: leaves its product"),
		),
	);
});

it("reads script-written anchors beside a declared loader registration", async () => {
	const script = "dist/cloudsoup/parts/search-index.js";
	const result = await sourceLinkReport({
		"src/cloudsoup/build/config.mjs": {
			parts: { out: "cloudsoup/parts", files: [{ name: "search-index" }] },
		},
		"dist/cloudsoup/index.html": approved,
		[script]:
			'window.CTales.parts.register("search-index",{"areas":[],"uncovered":[{"html":"<p>Item</p>"}]});\n' +
			'if (typeof document !== "undefined") document.body.innerHTML = `<a href="https://example.org/">Guide</a>`;',
	});

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${script}:2: leaves its product`),
		),
	);
});
