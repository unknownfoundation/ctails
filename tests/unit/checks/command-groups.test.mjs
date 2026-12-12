// The site entry points dispatch focused commands and declare the full groups.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, describe, it } from "node:test";
import { siteGates } from "../../../scripts/run-gates.mjs";
import { makeTree, removeTrees } from "./tree.mjs";

const root = new URL("../../../", import.meta.url);
const scripts = JSON.parse(
	readFileSync(new URL("package.json", root), "utf8"),
).scripts;
const npm = (...args) =>
	spawnSync("npm", ["run", "--silent", ...args], {
		cwd: root,
		encoding: "utf8",
	});

describe("site command groups", () => {
	after(removeTrees);
	it("CB.03 CB.04 declares every test and keeps inspection free of browser, server and writers", () => {
		assert.deepEqual(
			siteGates.check.map((gate) => gate.name),
			[
				"build",
				"checks",
				"built-links",
				"unused",
				"spelling",
				"imports",
				"duplicates",
			],
		);
		assert.deepEqual(
			siteGates.test.map((gate) => gate.name),
			[
				"build",
				"published-addresses",
				"golden",
				"review-build",
				"unit",
				"build-tests",
				"git",
				"browser",
			],
		);
		assert.ok(
			siteGates.check.every(
				(gate) =>
					!gate.args.some((arg) => /browser|serve|fetch|generate/.test(arg)),
			),
		);
	});

	for (const [description, line, accepted] of [
		[
			"accepts the leaf count with no findings",
			"links: 181 built pages read, 6280 links to pages read, 180 source-law pages read, 41 loader parts read, 12 scripts read, 58117 anchors read, 0 source-link exceptions used, 0 findings, 138 source files",
			true,
		],
		[
			"refuses findings",
			"links: 181 built pages read, 6280 links to pages read, 180 source-law pages read, 41 loader parts read, 12 scripts read, 58117 anchors read, 0 source-link exceptions used, 10 findings, 138 source files",
			false,
		],
		[
			"refuses a malformed source count",
			"links: 181 built pages read, 6280 links to pages read, 180 source-law pages read, 41 loader parts read, 12 scripts read, 58117 anchors read, 0 source-link exceptions used, 0 findings, unknown source files",
			false,
		],
		["refuses a missing count", "", false],
	]) {
		it("built links " + description, () => {
			const gate = siteGates.check.find((gate) => gate.name === "built-links");
			assert.equal(gate.count.test(line), accepted);
		});
	}

	it("CB.07 RP.03 names the check transcript on the last line, including on refusal", () => {
		assert.deepEqual(
			Object.keys(scripts).filter((name) => name.startsWith("check:")),
			[],
		);
		const selected = npm("check", "--", "names");
		assert.equal(selected.status, 0, selected.stderr + selected.stdout);
		assert.match(selected.stdout, /all: 1 checks run, 0 failed/);
		assert.match(
			selected.stdout.trimEnd().split("\n").at(-1),
			/log reports\/checks\/check-names\.log$/,
		);
		assert.equal(
			readFileSync(new URL("reports/checks/check-names.log", root), "utf8"),
			selected.stdout,
		);
		assert.doesNotMatch(selected.stdout, /assets\.mjs/);
		const unknown = npm("check", "--", "absent-check");
		assert.notEqual(unknown.status, 0);
		assert.match(unknown.stdout, /assets.*names/s);
		assert.match(
			unknown.stdout.trimEnd().split("\n").at(-1),
			/log reports\/checks\/check-selection\.log$/,
		);
	});

	it("RP.02 Git and the source walk skip only the site report tree", () => {
		const fixture = makeTree({
			// The site's rule must also work inside a repository that ignores reports at any depth.
			".gitignore": "reports/\n",
			"src/site/.gitignore": readFileSync(new URL(".gitignore", root), "utf8"),
		});
		const git = (...args) =>
			spawnSync("git", args, { cwd: fixture, encoding: "utf8" });
		assert.equal(git("init", "-q").status, 0);
		for (const path of ["reports/top.txt", "reports/frames/frame.png"]) {
			const ignored = git(
				"check-ignore",
				"-v",
				"--no-index",
				"src/site/" + path,
			);
			assert.equal(ignored.status, 0, ignored.stderr);
			assert.match(ignored.stdout, /^src\/site\/\.gitignore:/);
		}
		const retired = ["test", "results"].join("-");
		for (const path of [
			"scripts/check.mjs",
			"scripts/reports/member.mjs",
			"src/example/content/reports/member.md",
			retired + "/file.txt",
		]) {
			const visible = git("check-ignore", "--no-index", "src/site/" + path);
			assert.equal(visible.status, 1, visible.stdout + visible.stderr);
		}
		const sourceRoot = makeTree({
			"README.md": "# Site\n",
			"reports/frames/report.html": "<p>Report</p>",
			"scripts/reports/member.mjs": "// Source member\n",
		});
		const checker = new URL("scripts/check/lib.mjs", root);
		const source = `import { ROOT, rel, walk } from ${JSON.stringify(checker.href)};
      console.log(JSON.stringify(walk(ROOT).map(rel)));`;
		const result = spawnSync(
			process.execPath,
			["--input-type=module", "--eval", source, "--", "--root=" + sourceRoot],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(JSON.parse(result.stdout), [
			"README.md",
			"scripts/reports/member.mjs",
		]);
	});

	it("RP.05 gives current destinations for the check, test and acceptance transcripts", () => {
		const commands = readFileSync(
			new URL("docs/development/commands.md", root),
			"utf8",
		);
		assert.match(
			commands,
			/^The site check gate writes to `reports\/checks\/`, the test gate to `reports\/tests\/` and built-product acceptance to `reports\/acceptance\/`\./m,
		);
		const testing = readFileSync(
			new URL("docs/development/tests.md", root),
			"utf8",
		);
		assert.match(
			testing,
			/^\| `reports\/checks\/` \| Full and focused check transcripts\./m,
		);
		assert.match(
			testing,
			/^\| `reports\/tests\/` \| Full test gate transcript\./m,
		);
		assert.match(
			testing,
			/^\| `reports\/acceptance\/` \| One transcript per acceptance run/m,
		);
	});

	it("RP.05 sends saved address lists and their browser readers to the same reports", () => {
		const lines = readFileSync(
			new URL("docs/development/tests.md", root),
			"utf8",
		).split("\n");
		for (const [writer, name] of [
			["test:tree", "soup-tree-changes.txt"],
			["test:changed-pages", "changed-cloudsoup.txt"],
		]) {
			const path = "reports/addresses/" + name;
			assert.deepEqual(
				lines.filter(
					(line) =>
						line.startsWith("npm run " + writer + " --") &&
						line.includes("--list="),
				),
				[
					`npm run ${writer} -- cloudsoup --against="$REFERENCE" --list=${path}`,
				],
			);
			assert.ok(
				lines.some(
					(line) =>
						line.startsWith("npm run browser:frames --") &&
						line.endsWith("--only=" + path),
				),
				path,
			);
		}
		assert.ok(
			lines.some(
				(line) =>
					line.startsWith("npm run browser:shards -- frames ") &&
					line.endsWith("--only=reports/addresses/changed-cloudsoup.txt"),
			),
		);
	});

	it("CB.08 the grouped selectors list their accepted arguments on refusal", () => {
		for (const [name, choices] of [
			["build:product", /cloudballoon.*cloudforest.*cloudsoup.*cloudsunset/s],
			["test:suite", /unit.*build.*all/s],
			["browser:suite", /look.*table.*all/s],
		]) {
			const result = npm(name, "--", "absent");
			assert.notEqual(result.status, 0);
			assert.match(result.stderr, choices);
		}
	});

	it("CB.16 describes check discovery, its plant and the package rule", () => {
		const testing = readFileSync(
			new URL("docs/development/tests.md", root),
			"utf8",
		);
		assert.match(
			testing,
			/new check[^\n]*scripts\/check\/[^\n]*all\.mjs[^\n]*plant[^\n]*package\.json/i,
		);
	});
});
