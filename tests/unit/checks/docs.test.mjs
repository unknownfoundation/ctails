// Copied generators let each fixture render its own registries.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { copySourceFiles, makeTree, runCheck, removeTrees } from "./tree.mjs";
import { keepingDoc } from "../../../scripts/generate/keeping.mjs";

const GENERATORS = ["docs", "rules", "keyboard", "keeping"];
const generators = Object.fromEntries(
	GENERATORS.map((name) => [
		`scripts/generate/${name}.mjs`,
		readFileSync(
			fileURLToPath(
				new URL(`../../../scripts/generate/${name}.mjs`, import.meta.url),
			),
			"utf8",
		),
	]),
);
const PAGES = {
	pages: { "soup/index.html": { name: "Home", is: "the page" } },
	states: [{ page: "soup/index.html", state: "", shows: "the page" }],
};
const PAGES_WORKFLOW = ".github/workflows/pages.yml";
const RELEASE_CONFIGURATION_FINDING =
	"docs: .github: keep only workflows/pages.yml or remove the directory";

const generatorTree = (files) => {
	const root = makeTree({ ...generators, ...files });
	copySourceFiles(root);
	return root;
};
const tree = (changes = {}) =>
	generatorTree({
		"docs/soup/overview.md": "A site.\n",
		"data/soup/content/catalogue.json": {},
		"docs/soup/data.md": "How a value is read.\n",
		...changes,
	});

const keepingPath = "docs/family/keeping.md";
const keeping =
	"# Keeping\n\n<!-- Keys from src/shared/storage-keys.json -->\nOld keys\n<!-- End Keys -->\n\n<!-- Owners from src/shared/storage-keys.json -->\nOld owners\n<!-- End Owners -->\n";
const keepingTree = (document) =>
	tree({
		[keepingPath]: document,
		"src/shared/storage-keys.json": { keys: [], managers: [] },
	});
const generate = (root, ...args) =>
	spawnSync(process.execPath, ["scripts/generate/docs.mjs", ...args], {
		cwd: root,
		encoding: "utf8",
	});
const releaseTree = (changes = {}) => {
	const root = tree({
		[keepingPath]: keeping,
		"src/shared/storage-keys.json": { keys: [], managers: [] },
		"scripts/generate/repository.mjs":
			"export const repositoryDocs = () => [];\n",
		...changes,
	});
	const rendered = generate(root, "family");
	assert.equal(rendered.status, 0, rendered.stderr);
	return root;
};

describe("docs check", () => {
	after(removeTrees);

	it("F057 the generated keeping guide describes pruning unused snapshots of the current format", () => {
		const [, text] = keepingDoc();
		const owner = text
			.split("\n")
			.find((line) => line.startsWith("| Forest saved-game |"));
		assert.match(owner, /prune unused snapshots of the current format/);
	});

	it("requires the storage guide to match the writer's referenced format", () => {
		const formatFile = "src/cloudballoon/consts/answer-history.mjs";
		const root = releaseTree({
			[formatFile]: "export const ANSWER_HISTORY_VERSION = 2;\n",
			"src/shared/storage-keys.json": {
				keys: [
					{
						key: "cloudballoon.answered.<area>",
						product: "Cloud Balloon",
						holds: "question IDs",
						written: "an answer is confirmed",
						format: { file: formatFile, export: "ANSWER_HISTORY_VERSION" },
						manager: "Balloon answers",
					},
				],
				managers: [],
			},
		});
		const document = readFileSync(join(root, keepingPath), "utf8");
		assert.match(document, /answer is confirmed \| 2 \|/);
		writeFileSync(
			join(root, keepingPath),
			document.replace(
				"answer is confirmed | 2 |",
				"answer is confirmed | 1 |",
			),
		);
		const stale = runCheck("docs", root);
		assert.equal(stale.code, 1, stale.stderr);
		assert.match(
			stale.lines.join("\n"),
			/tables differ from what src\/shared\/storage-keys\.json gives/,
		);
	});

	it("N024 names the unclosed Owners table and leaves the family guide intact", () => {
		const document = keeping.replace("<!-- End Owners -->\n", "");
		const root = keepingTree(document);
		const refused = generate(root, "family");
		assert.equal(refused.status, 1, refused.stderr);
		assert.match(
			refused.stderr,
			/docs\/family\/keeping\.md: expected one marked Owners table/,
		);
		assert.equal(readFileSync(join(root, keepingPath), "utf8"), document);

		const lawful = keepingTree(keeping);
		const rendered = generate(lawful, "family");
		assert.equal(rendered.status, 0, rendered.stderr);
		assert.match(
			readFileSync(join(lawful, keepingPath), "utf8"),
			/\| Owner \| Scope \| Keys \| Actions \|/,
		);
	});

	it("SF.04 the default docs check names the registry and generator when the keeping tables drift", () => {
		const root = tree({
			[keepingPath]: keeping,
			"src/shared/storage-keys.json": { keys: [], managers: [] },
			"scripts/generate/repository.mjs":
				"export const repositoryDocs = () => [];\n",
		});
		const stale = runCheck("docs", root);
		assert.equal(stale.code, 1, stale.stderr);
		assert.ok(
			stale.lines.includes(
				"docs: docs/family/keeping.md: its tables differ from what src/shared/storage-keys.json gives (node scripts/generate/docs.mjs family)",
			),
			stale.lines.join("\n"),
		);
		assert.equal(readFileSync(join(root, keepingPath), "utf8"), keeping);

		const refreshed = generate(root, "family");
		assert.equal(refreshed.status, 0, refreshed.stderr);
		const fresh = runCheck("docs", root);
		assert.equal(fresh.code, 0, fresh.lines.join("\n") + fresh.stderr);
		assert.equal(
			fresh.last,
			"docs: 3 docs read, 0 generated docs read, 0 findings",
		);
	});

	it("N027 preserves nested choice order and surrounding prose on repeat generation", () => {
		const path = "docs/soup/rules/play.md";
		const before = "# Play\n\nChoose at the table.\n\n";
		const after = "## Turns\n\nTake your turn.\n";
		const root = tree({
			"src/soup/config/rules/play.json": {
				choices: [
					["Zebra", "Owl"],
					["Fox", "Crow"],
				],
			},
			[path]: before + "## Settings\n\nOld value.\n\n" + after,
		});
		const rendered = generate(root, "soup");
		assert.equal(rendered.status, 0, rendered.stderr);
		const document = readFileSync(join(root, path), "utf8");
		assert.equal(document.slice(0, document.indexOf("## Settings")), before);
		assert.equal(document.slice(document.indexOf("## Turns")), after);
		assert.match(document, /^\| `choices` \| Zebra, Owl; Fox, Crow \|$/m);
		const repeated = generate(root, "soup");
		assert.equal(repeated.status, 0, repeated.stderr);
		assert.equal(readFileSync(join(root, path), "utf8"), document);
	});

	it("N028 refuses an extra argument before writing the family guide", () => {
		const root = keepingTree(keeping);
		const refused = generate(root, "family", "unexpected");
		assert.equal(readFileSync(join(root, keepingPath), "utf8"), keeping);
		assert.equal(refused.status, 2, refused.stderr);
		assert.match(refused.stderr, /usage: node scripts\/generate\/docs\.mjs/);
		assert.equal(refused.stdout, "");

		const rendered = generate(root, "family");
		assert.equal(rendered.status, 0, rendered.stderr);
		assert.equal(
			rendered.stdout.trim(),
			"docs: docs/family/keeping.md written",
		);
		assert.match(
			readFileSync(join(root, keepingPath), "utf8"),
			/\| Owner \| Scope \| Keys \| Actions \|/,
		);
	});

	it("ends green on a site whose docs are present and hold no date, draft or plan", () => {
		const result = runCheck("docs", tree(), ["soup"]);
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"docs: 2 docs read, 0 generated docs read, 0 findings in soup",
		);
	});

	it("ends red, naming the reason, where the run reads no doc", () => {
		const result = runCheck("docs", tree(), ["nosuch"]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: read no docs: no README and no doc was read",
			),
		);
	});

	it("says it read nothing on an empty root, with no generator in it, and does not crash", () => {
		const result = runCheck("docs", makeTree());
		assert.equal(result.code, 1);
		assert.equal(result.stderr, "");
		assert.ok(
			result.lines.includes(
				"docs: read no docs: no README and no doc was read",
			),
		);
		assert.match(
			result.last,
			/^docs: 0 docs read, 0 generated docs read, \d+ findings?$/,
		);
	});

	it("finds a site that has a registry to render and no generator in the tree", () => {
		const result = runCheck(
			"docs",
			makeTree({
				"docs/soup/overview.md": "A site.\n",
				"data/soup/content/catalogue.json": {},
				"docs/soup/data.md": "x\n",
			}),
			["soup"],
		);
		assert.ok(
			result.lines.includes(
				"docs: scripts/generate/docs.mjs: is missing, so the docs a registry gives cannot be rendered",
			),
		);
	});

	it("finds a site with no required data doc", () => {
		const result = runCheck(
			"docs",
			generatorTree({
				"docs/soup/overview.md": "A site.\n",
				"data/soup/content/catalogue.json": {},
			}),
			["soup"],
		);
		assert.ok(result.lines.includes("docs: docs/soup: no data.md"));
	});

	it("requires the overview even when an app readme exists", () => {
		const result = runCheck(
			"docs",
			generatorTree({
				"src/soup/README.md": "# Soup",
				"docs/soup/data.md": "# Records",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(result.lines.includes("docs: docs/soup: no overview.md"));
		assert.ok(
			result.lines.includes(
				"docs: src/soup/README.md: use the product overview",
			),
		);
	});

	it("rejects a nested readme and release hosting instructions", () => {
		const result = runCheck(
			"docs",
			tree({
				"shared/README.md": "# Repeated guide",
				"docs/soup/data.md": "Publish with GitHub Pages.\n",
			}),
		);
		for (const finding of [
			"shared/README.md: use the site documentation",
			"docs/soup/data.md:1: release and hosting instructions belong outside the site documentation",
		]) {
			assert.ok(
				result.lines.includes("docs: " + finding),
				result.lines.join("\n"),
			);
		}
	});

	it("allows the site layout without .github", () => {
		const result = runCheck("docs", releaseTree());
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"docs: 3 docs read, 0 generated docs read, 0 findings",
		);
	});

	it("allows .github with only the Pages workflow", () => {
		const result = runCheck(
			"docs",
			releaseTree({ [PAGES_WORKFLOW]: "name: Pages\n" }),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"docs: 3 docs read, 0 generated docs read, 0 findings",
		);
	});

	for (const extraFile of [
		".github/empty/.keep",
		".github/workflows/preview.yml",
	]) {
		it(`rejects .github with the Pages workflow and an extra file at ${extraFile}`, () => {
			const result = runCheck(
				"docs",
				releaseTree({ [PAGES_WORKFLOW]: "name: Pages\n", [extraFile]: "" }),
			);
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.deepEqual(result.lines, [
				RELEASE_CONFIGURATION_FINDING,
				"docs: 3 docs read, 0 generated docs read, 1 finding",
			]);
		});
	}

	for (const directory of [".github", PAGES_WORKFLOW]) {
		it(`requires a Pages workflow file when ${directory} is a directory`, () => {
			const root = releaseTree();
			mkdirSync(join(root, directory), { recursive: true });
			const result = runCheck("docs", root);
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.deepEqual(result.lines, [
				RELEASE_CONFIGURATION_FINDING,
				"docs: 3 docs read, 0 generated docs read, 1 finding",
			]);
		});
	}

	it("keeps AWS feature and service names in the reference", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md":
					"The card compares Standard Workflows with Express Workflows.\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("checks npm script names in prose and command examples", () => {
		const result = runCheck(
			"docs",
			tree({
				"package.json": { scripts: { "build:soup": "node build.mjs" } },
				"docs/soup/data.md":
					"Run `npm run build:soup`.\n\n```sh\nnpm run missing -- --example\n```\n",
			}),
			["soup"],
		);
		assert.deepEqual(
			result.lines.filter((line) => line.includes("npm script")),
			[
				'docs: docs/soup/data.md:4: npm script "missing" is missing from package.json',
			],
		);
	});

	it("allows a field key in a reference column and a selector in a case step", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/config.md":
					"| Key | Effect |\n|---|---|\n| `showPanel` | Opens the panel. |\n",
				"docs/soup/cases.md":
					'| Scene | Opens At | Steps |\n|---|---|---|\n| Choose a card | Home | Press `label:has(input[name="card"])` |\n',
			}),
			["soup"],
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("refuses an implementation call in a reference column and an identifier in its explanation", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/config.md":
					"| Key | Effect |\n|---|---|\n| `renderPanel()` | Calls `showPanel`. |\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) => line.includes("code identifier")).length,
			2,
		);
	});

	for (const phrase of [
		"previously",
		"used to",
		"no longer",
		"will",
		"planned",
		"later",
		"for now",
		"temporary",
		"legacy",
	]) {
		it(`refuses the time-relative wording "${phrase}" in prose`, () => {
			const result = runCheck(
				"docs",
				tree({
					"docs/soup/data.md": `A guide ${phrase} describes the card.\n`,
				}),
				["soup"],
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some(
					(line) =>
						line.includes("docs/soup/data.md:1:") && line.includes(phrase),
				),
			);
		});
	}

	for (const identifier of [
		"renderPanel()",
		"renderPanel",
		"render_panel",
		"`renderPanel()`",
		"panel.render()",
		"`formatName(first, last)`",
		"`PanelRenderer`",
	]) {
		it(`refuses the code identifier ${identifier} in prose`, () => {
			const result = runCheck(
				"docs",
				tree({ "docs/soup/data.md": `Open the card with ${identifier}.\n` }),
				["soup"],
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some((line) =>
					line.includes("docs/soup/data.md:1: code identifier"),
				),
			);
		});
	}

	it("accepts a registered parameter and callable syntax in a fenced example", () => {
		const document = "Open `?mode=cards`.\n\n```js\nrenderPanel();\n```\n";
		const result = runCheck("docs", tree({ "docs/soup/data.md": document }), [
			"soup",
		]);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("finds a doc that names a file nowhere in the repository", () => {
		const result = runCheck(
			"docs",
			tree({ "docs/soup/data.md": "See `lib/nowhere.mjs`.\n" }),
			["soup"],
		);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md: names `lib/nowhere.mjs`, which does not exist",
			),
		);
	});

	it("RP.05 resolves all six report folders in a tree with no generated output", () => {
		const folders = [
			"reports/checks/",
			"reports/tests/",
			"reports/acceptance/",
			"reports/addresses/",
			"reports/frames/",
			"reports/changes/",
		];
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": folders
					.map((folder) => "Open `" + folder + "`.")
					.join("\n"),
			}),
			["soup"],
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"docs: 2 docs read, 0 generated docs read, 0 findings in soup",
		);
	});

	it("RP.05 resolves nested source files normally and refuses unregistered report paths", () => {
		const result = runCheck(
			"docs",
			tree({
				"scripts/reports/frames/probe.mjs": "// A source file.\n",
				"docs/soup/data.md":
					"See `scripts/reports/frames/probe.mjs`, `reports/chceks/`, `scripts/reports/checks/` and `reports/frames/elsewhere/`.\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.deepEqual(
			result.lines.filter((line) => line.includes("does not exist")),
			[
				"docs: docs/soup/data.md: names `reports/chceks`, which does not exist",
				"docs: docs/soup/data.md: names `reports/frames/elsewhere`, which does not exist",
				"docs: docs/soup/data.md: names `scripts/reports/checks`, which does not exist",
			],
		);
		assert.equal(
			result.last,
			"docs: 2 docs read, 0 generated docs read, 3 findings in soup",
		);
	});

	it("resolves Markdown links from their containing document, with query and fragment removed", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md":
					"[States](nested/guide.md?view=print#states) and [AWS](https://example.test/not-local.md).\n",
				"docs/soup/nested/guide.md": "# States\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"docs: 3 docs read, 0 generated docs read, 0 findings in soup",
		);
	});

	it("requires local fragments to match Markdown headings, including repeat headings", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md":
					"# Data\n[Own](#data) [Missing](#ghost) [First](guide.md#service-model) [Second](guide.md#service-model-1) [Invalid](guide.md#hidden) [Accent](guide.md#caf%C3%A9)\n",
				"docs/soup/guide.md":
					"# Guide\n## Service `Model`\n## Service Model\n\nCafé\n----\n\n```md\n# Hidden\n```\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) => line.includes("fragment")).length,
			2,
			result.lines.join("\n"),
		);
		for (const destination of ["#ghost", "guide.md#hidden"])
			assert.ok(
				result.lines.some((line) => line.includes(`\`${destination}\``)),
			);
	});

	for (const [claim, heading, findings] of [
		[
			"refuses a heading found only in another guide",
			"Other Heading",
			[
				"docs: docs/soup/overview.md:2: links to `extra.md#shared-heading`, which has no matching heading fragment",
			],
		],
		["accepts a heading in the guide named by the link", "Shared Heading", []],
	]) {
		it(`N138 ${claim}`, () => {
			const root = makeTree({
				"scripts/generate/docs.mjs": "export const registryDocs = () => [];",
				"data/soup/content/catalogue.json": {},
				"docs/soup/overview.md":
					"[First](data.md#shared-heading)\n[Second](extra.md#shared-heading)\n",
				"docs/soup/data.md": "# Shared Heading\n",
				"docs/soup/extra.md": `# ${heading}\n`,
			});
			const result = runCheck("all", root, ["--check=docs", "soup"]);
			assert.deepEqual(
				result.lines.filter((line) => line.startsWith("docs: docs/")),
				findings,
			);
			assert.equal(
				result.code,
				findings.length,
				result.stderr || result.lines.join("\n"),
			);
			assert.ok(
				result.lines.includes(
					`docs: 3 docs read, 0 generated docs read, ${findings.length ? "1 finding" : "0 findings"} in soup`,
				),
			);
			assert.equal(result.last, `all: 1 checks run, ${findings.length} failed`);
		});
	}

	it("refuses implementation names, source line references and unrelated source links", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": [
					"The function `walk` reads the tree.",
					"The method `open` reads a record.",
					"See `scripts/build/site.mjs:79`.",
					"[Escaper](../../scripts/lib/escape.mjs).",
					"[Example test](../../tests/unit/soup/example.test.mjs).",
					"Run `node scripts/build/node-version.mjs && node --test tests/unit/soup/example.test.mjs`.",
					"Edit the [settings](../../src/soup/config/site.json).",
					"Edit the [scale](../../src/soup/scale.css).",
					"1. Open the [template](../../src/soup/page.mjs) and replace the label.",
				].join("\n"),
				"scripts/build/site.mjs": "",
				"scripts/lib/escape.mjs": "",
				"tests/unit/soup/example.test.mjs": "",
				"src/soup/config/site.json": {},
				"src/soup/scale.css": "",
				"src/soup/page.mjs": "",
				"docs/soup/config.md": "# Settings",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		const findings = result.lines.filter((line) =>
			line.startsWith("docs: docs/soup/data.md:"),
		);
		assert.equal(findings.length, 4, result.lines.join("\n"));
		for (const [index, line] of findings.entries())
			assert.match(line, new RegExp(`data\\.md:${index + 1}:`));
	});

	it("refuses a bug report, project history and a dated month in documentation", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md":
					"Known bug: the timer freezes.\nThe build was rewritten to use a manifest.\nMay 2025.\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		for (const [line, reason] of [
			[1, "a bug report"],
			[2, "time-relative wording"],
			[3, "a calendar date"],
		]) {
			assert.ok(
				result.lines.some((text) =>
					text.startsWith(`docs: docs/soup/data.md:${line}: ${reason}`),
				),
				result.lines.join("\n"),
			);
		}
	});

	it("checks a public product guide using only the files its site ships", () => {
		const result = runCheck(
			"docs",
			generatorTree({
				"src/cloudexample/data/source.json": { fingerprint: "example" },
				"docs/cloudexample/overview.md": "# Overview",
				"docs/cloudexample/data.md": "# Data",
			}),
			["cloudexample"],
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("finds an inline link whose target only exists at a different path", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": "[States](nested/guide.md#states).\n",
				"docs/other/nested/guide.md": "# States\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md:1: links to `nested/guide.md#states`, which does not exist",
			),
		);
	});

	it("finds a missing reference link destination in an app document", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md":
					'[Guide][operator]\n\n[operator]: <nested/guide.md> "Guide"\n',
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md:3: links to `nested/guide.md`, which does not exist",
			),
		);
	});

	it("finds a relative link that names a path outside the site even if it could resolve", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": "[Parent](../../../).\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md:1: links outside the site to `../../../`",
			),
		);
	});

	it("finds a link through a symbolic link to a file outside the site tree", () => {
		const outside = makeTree({ "guide.md": "# Guide\n" });
		const root = tree({ "docs/soup/data.md": "[Guide](guide.md).\n" });
		symlinkSync(join(outside, "guide.md"), join(root, "docs/soup/guide.md"));
		const result = runCheck("docs", root, ["soup"]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md:1: links to `guide.md`, which does not exist",
			),
		);
	});

	it("does not accept a qualified code span merely because another directory ends with that path", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": "See `lib/reader.mjs`.\n",
				"src/other/lib/reader.mjs": "",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md: names `lib/reader.mjs`, which does not exist",
			),
		);
	});

	it("accepts an output address present in the page registry without its built file", () => {
		const result = runCheck(
			"docs",
			tree({
				"src/soup/pages.json": PAGES,
				"docs/soup/states.md": "A hand edit.\n",
				"docs/soup/cases.md": "A hand edit.\n",
				"docs/soup/data.md": "Open `soup/index.html?state=home`.\n",
			}),
			["soup"],
		);
		assert.deepEqual(
			result.lines.filter((line) => line.includes("does not exist")),
			[],
		);
	});

	it("finds an unregistered output address unless the actual app build contains it", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/soup/data.md": "Open `soup/other.html`.\n",
				"examples/soup/other.html": "A decoy.\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/data.md: names `soup/other.html`, which does not exist",
			),
		);
	});

	it("applies the link and present-state rules to the journal guide and other documents", () => {
		const result = runCheck(
			"docs",
			tree({
				"docs/development/changes.md": "Task T-test-1.\n",
				"docs/development/tests.md": "A draft. [Guide](missing.md).\n",
			}),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(
			result.lines.filter((line) => line.includes("T-test-1")),
			[
				"docs: docs/development/changes.md:1: task ID T-test-1 is not permitted in site documentation",
			],
		);
		assert.ok(
			result.lines.includes(
				'docs: docs/development/tests.md:1: time-relative wording "draft"',
			),
		);
		assert.ok(
			result.lines.includes(
				"docs: docs/development/tests.md:1: links to `missing.md`, which does not exist",
			),
		);
		assert.match(result.last, /^docs: 4 docs read, /);
	});

	it("finds a generated doc that differs from its registry, and counts one that is as written", () => {
		const base = {
			"src/soup/pages.json": PAGES,
			"docs/soup/states.md": "by hand\n",
			"docs/soup/data.md": "",
			"docs/soup/cases.md": "by hand\n",
		};
		const result = runCheck("docs", tree(base), ["soup"]);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/states.md: differs from what its registry gives (node scripts/generate/docs.mjs soup)",
			),
		);
		assert.match(result.last, /^docs: \d+ docs read, 2 generated docs read, /);
	});

	it("reports a missing generated file even when the other generated files exist", () => {
		const result = runCheck(
			"docs",
			tree({
				"src/soup/pages.json": PAGES,
				"docs/soup/states.md": "by hand\n",
			}),
			["soup"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docs: docs/soup/cases.md: missing generated file (node scripts/generate/docs.mjs soup)",
			),
		);
	});
});
