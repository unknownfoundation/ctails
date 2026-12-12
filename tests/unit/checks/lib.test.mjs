// Source checks see the Git population, while built-page checks still see their distributions.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { SITE_REGISTRY_PATH } from "../../../scripts/build/places.mjs";
import { runCheck } from "./tree.mjs";

function repository(t, files, tracked) {
	const root = mkdtempSync(join(tmpdir(), "check-population-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const git = (...args) => {
		const result = spawnSync("git", ["-C", root, ...args], {
			encoding: "utf8",
		});
		assert.equal(result.status, 0, result.stderr || result.error?.message);
	};
	git("init", "--quiet");
	const contents = {
		".gitignore": "private-notes/\nlocal-notes.md\nforced/\ndist/\nreports/\n",
		".git/info/exclude": "excluded/\n",
		...files,
	};
	for (const [path, text] of Object.entries(contents)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	git("add", "--force", "--", ".gitignore", ...tracked);
	return root;
}

describe("the source population of repository checks", () => {
	it("mentions reports tracked and unignored files but leaves ignored source and output to their own checks", (t) => {
		const marker = ["TO", "DO"].join("") + "\n";
		const paths = [
			"tracked.md",
			"untracked.md",
			"forced/tracked.md",
			"private-notes/guide.md",
			"local-notes.md",
			"excluded/guide.md",
			"dist/guide.md",
			"reports/guide.md",
			"dist/cloudsoup/guide.md",
		];
		const root = repository(
			t,
			{
				".git/info/exclude": "excluded/\n" + SITE_REGISTRY_PATH + "\n",
				...Object.fromEntries(paths.map((path) => [path, marker])),
				"src/shared/config/robots-agents.json": '{"allowed": []}',
				"dist/index.html": "<html><head></head><body></body></html>",
				"dist/cloudsoup/index.html": "<html><head></head><body></body></html>",
			},
			[
				"tracked.md",
				"forced/tracked.md",
				"src/shared/config/robots-agents.json",
			],
		);

		const built = runCheck("robots", root);
		assert.equal(built.code, 1, built.stderr);
		assert.deepEqual(built.lines, [
			"robots: dist/cloudsoup/index.html: missing robots meta in the head",
			"robots: dist/index.html: missing robots meta in the head",
			"robots: 2 built pages read, 0 robots metas read, 2 findings",
		]);
		const mentions = runCheck("mentions", root);
		assert.equal(mentions.code, 1, mentions.stderr);
		assert.deepEqual(mentions.lines, [
			...["forced/tracked.md", "tracked.md", "untracked.md"].map(
				(path) => `mentions: ${path}:1: an open task marker: ${marker.trim()}`,
			),
			"mentions: 4 docs and code files read, 3 findings",
		]);
	});

	it("docs reports tracked and unignored nested readmes but does not report ignored ones", (t) => {
		const paths = [
			"tracked/README.md",
			"untracked/README.md",
			"forced/README.md",
			"private-notes/README.md",
			"excluded/README.md",
		];
		const root = repository(
			t,
			{
				...Object.fromEntries(paths.map((path) => [path, "A guide.\n"])),
				"docs/guide.md": "A guide.\n",
				"docs/family/keeping.md": "# Keeping\n",
				"scripts/generate/keeping.mjs":
					"export function keepingDoc() { return ['docs/family/keeping.md', '# Keeping\\n']; }\n",
				"local-notes.md": "A guide.\n",
				"dist/README.md": "A guide.\n",
				"reports/README.md": "A guide.\n",
			},
			[
				"tracked/README.md",
				"forced/README.md",
				"docs/guide.md",
				"docs/family/keeping.md",
				"scripts/generate/keeping.mjs",
			],
		);
		const docs = runCheck("docs", root);
		assert.equal(docs.code, 1, docs.stderr);
		assert.deepEqual(docs.lines, [
			...["forced/README.md", "tracked/README.md", "untracked/README.md"].map(
				(path) => `docs: ${path}: use the site documentation`,
			),
			"docs: 2 docs read, 0 generated docs read, 3 findings",
		]);
	});
});

describe("the source population of per-site checks", () => {
	it("reports the distinct source files read by the check in its count line", (t) => {
		const valid = JSON.stringify({
			pages: { "/": {} },
			states: [{ page: "/", state: "", shows: "Home" }],
		});
		const root = repository(
			t,
			{
				"src/cloudsoup/pages.json": valid,
				"src/cloudsunset/pages.json": valid,
				"src/cloudsunset/extra.json": "{}",
			},
			["src/cloudsoup/pages.json", "src/cloudsunset/pages.json"],
		);
		const pages = runCheck("pages", root);
		assert.equal(pages.code, 0, pages.stderr);
		assert.equal(pages.sourceFiles, 2);
	});

	it("pages reads tracked and unignored app registries but not an ignored local app", (t) => {
		const valid = JSON.stringify({
			pages: { "/": {} },
			states: [{ page: "/", state: "", shows: "Home" }],
		});
		const root = repository(
			t,
			{
				".gitignore": "src/local/\nsrc/forced/\n",
				"src/cloudsoup/pages.json": valid,
				"src/forced/pages.json": valid,
				"src/untracked/pages.json": valid,
				"src/local/pages.json": "{",
			},
			["src/cloudsoup/pages.json", "src/forced/pages.json"],
		);
		const pages = runCheck("pages", root);
		assert.deepEqual(
			{ code: pages.code, lines: pages.lines },
			{ code: 0, lines: ["pages: 3 states read, 3 pages read, 0 findings"] },
		);
	});

	it("magic reads tracked and unignored app entry stylesheets but not ignored entry stylesheets", (t) => {
		const app = "src/cloudsoup";
		const rawStyle = "a { padding: 17px; }\n";
		const root = repository(
			t,
			{
				".gitignore": `${app}/local.css\n${app}/tracked.css\n`,
				[`${app}/local.css`]: rawStyle,
				[`${app}/tracked.css`]: rawStyle,
				[`${app}/untracked.css`]: rawStyle,
				[`${app}/core.css`]: "a { padding: var(--s-2); }\n",
				[`${app}/build.mjs`]: "const width = 17;\n",
			},
			[`${app}/tracked.css`, `${app}/core.css`, `${app}/build.mjs`],
		);
		const magic = runCheck("magic", root, ["cloudsoup"]);
		assert.equal(magic.code, 1, magic.stderr);
		assert.deepEqual(magic.lines, [
			`magic: ${app}/tracked.css:1: raw "17px"`,
			`magic: ${app}/untracked.css:1: raw "17px"`,
			"magic: 3 stylesheets and scripts read, 2 findings in cloudsoup",
		]);
	});
});
