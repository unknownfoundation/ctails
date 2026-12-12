// The golden compares the bytes and paths of the complete root distribution.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { describe, it } from "node:test";
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";
import {
	compareGolden,
	distributionRoots,
	saveGolden,
} from "../../../scripts/test/build-golden.mjs";

function build(t) {
	const root = mkdtempSync(join(tmpdir(), "build-golden-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const folder of [
		"dist",
		...["cloudsoup", "cloudforest", "cloudballoon", "cloudsunset"].map(
			(site) => "dist/" + site,
		),
	]) {
		mkdirSync(join(root, folder), { recursive: true });
		writeFileSync(join(root, folder, ".index"), "held");
	}
	return root;
}

describe("build golden", () => {
	it("MV.11 compares a relocated distribution by identity and finds exactly one changed file", (t) => {
		const root = build(t);
		const golden = saveGolden(root, "accepted");
		const movedRoots = { site: "relocated/dist" };
		mkdirSync(join(root, "relocated"), { recursive: true });
		renameSync(join(root, distributionRoots.site), join(root, movedRoots.site));

		assert.ok(
			golden.files.some(
				(file) =>
					file.distribution === "site" && file.path === "cloudsunset/.index",
			),
		);
		assert.deepEqual(compareGolden(root, golden, movedRoots), []);
		writeFileSync(join(root, movedRoots.site, "cloudsunset/.index"), "Held");
		assert.deepEqual(compareGolden(root, golden, movedRoots), [
			{ path: "site/cloudsunset/.index", change: "changed" },
		]);
	});

	it("CB.10 compares a second build, then names added, changed and removed paths", (t) => {
		const root = build(t);
		const candidate = build(t);
		const golden = saveGolden(root, "accepted");
		assert.equal(golden.files.length, 5);
		const members = golden.files.map(
			({ distribution, path }) => distribution + "/" + path,
		);
		assert.deepEqual(members, [...members].sort());
		assert.ok(
			golden.files.every(
				(file) => file.type === "file" && /^[a-f\d]{64}$/.test(file.sha256),
			),
		);
		assert.deepEqual(compareGolden(candidate, golden), []);
		writeFileSync(join(candidate, "dist/.index"), "Held");
		assert.deepEqual(compareGolden(candidate, golden), [
			{ path: "site/.index", change: "changed" },
		]);
		writeFileSync(join(candidate, "dist/added"), "added");
		rmSync(join(candidate, "dist/cloudsunset/.index"));
		assert.deepEqual(compareGolden(candidate, golden), [
			{ path: "site/.index", change: "changed" },
			{ path: "site/added", change: "added" },
			{ path: "site/cloudsunset/.index", change: "removed" },
		]);
	});

	it("CB.10 reports differences and a missing golden without failing test mode", (t) => {
		const root = build(t);
		writeFixtureSiteRegistry(root);
		const source = new URL("../../../scripts/", import.meta.url);
		mkdirSync(join(root, "scripts/test"), { recursive: true });
		mkdirSync(join(root, "scripts/build"), { recursive: true });
		cpSync(
			new URL("test/build-golden.mjs", source),
			join(root, "scripts/test/build-golden.mjs"),
		);
		cpSync(
			new URL("build/places.mjs", source),
			join(root, "scripts/build/places.mjs"),
		);
		const run = (mode) =>
			spawnSync(process.execPath, ["scripts/test/build-golden.mjs", mode], {
				cwd: root,
				encoding: "utf8",
			});
		assert.equal(run("strict").status, 1);
		const missing = run("report");
		assert.equal(missing.status, 0);
		assert.equal(missing.stdout.trim(), "build: no golden saved");
		saveGolden(root, "accepted");
		writeFileSync(join(root, "dist/.index"), "Held");
		const strict = run("strict");
		assert.equal(strict.status, 1);
		assert.match(strict.stdout, /^changed: site\/\.index$/m);
		const report = run("report");
		assert.equal(report.status, 0);
		assert.equal(
			report.stdout.trim(),
			"build: 1 files differ from the golden of accepted",
		);
	});

	it("CB.10 refuses symlinks in a distribution", (t) => {
		const root = build(t);
		symlinkSync("../outside", join(root, "dist/link"));
		assert.throws(() => saveGolden(root, "accepted"), /link.*symbolic link/);
	});

	it("CB.19 saves and compares the build of a committed site below the repository root", (t) => {
		const repository = mkdtempSync(join(tmpdir(), "build-golden-repository-"));
		t.after(() => rmSync(repository, { recursive: true, force: true }));
		const site = join(repository, "src/site");
		writeFixtureSiteRegistry(site);
		const scripts = new URL("../../../scripts/", import.meta.url);
		for (const path of ["build/places.mjs", "test/build-golden.mjs"]) {
			mkdirSync(join(site, "scripts", path.split("/")[0]), { recursive: true });
			cpSync(new URL(path, scripts), join(site, "scripts", path));
		}
		writeFileSync(
			join(site, "package.json"),
			JSON.stringify({ scripts: { build: "node build.mjs" } }),
		);
		writeFileSync(
			join(site, "build.mjs"),
			`
      import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
      for (const folder of ['dist', 'dist/cloudballoon', 'dist/cloudforest', 'dist/cloudsoup',
        'dist/cloudsunset']) {
        mkdirSync(folder, { recursive: true });
        writeFileSync(folder + '/index.html', readFileSync('index.html'));
      }
    `,
		);
		writeFileSync(join(site, "index.html"), "<title>Accepted</title>");
		writeFileSync(join(repository, ".gitignore"), "dist/\nreports/\n");
		const run = (command, args, cwd = repository) => {
			const result = spawnSync(command, args, { cwd, encoding: "utf8" });
			assert.equal(result.status, 0, result.stderr || result.error?.message);
			return result.stdout.trim();
		};
		run("git", ["init", "--quiet"]);
		run("git", ["add", "."]);
		run("git", [
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.test",
			"-c",
			"commit.gpgsign=false",
			"commit",
			"--quiet",
			"-m",
			"Hold the site sources",
		]);
		const revision = run("git", ["rev-parse", "HEAD"]);
		const golden = (action) =>
			run(process.execPath, ["src/site/scripts/test/build-golden.mjs", action]);
		assert.equal(
			golden("save"),
			`build: 5 files saved for the golden of ${revision}`,
		);
		run(process.execPath, ["build.mjs"], site);
		assert.equal(
			golden("strict"),
			`build: 0 files differ from the golden of ${revision}`,
		);
	});
});

function comparisonRepository(t) {
	const folder = mkdtempSync(join(tmpdir(), "build-comparison-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const repository = join(folder, "repository");
	const scratch = join(folder, "scratch");
	const temporary = join(folder, "temporary");
	for (const path of [repository, scratch, temporary]) mkdirSync(path);
	writeFixtureSiteRegistry(repository);

	const scripts = new URL("../../../scripts/", import.meta.url);
	for (const path of ["build/places.mjs", "test/build-golden.mjs"]) {
		mkdirSync(join(repository, "scripts", path.split("/")[0]), {
			recursive: true,
		});
		cpSync(new URL(path, scripts), join(repository, "scripts", path));
	}
	cpSync(
		new URL("build-golden/build.mjs", import.meta.url),
		join(repository, "build.mjs"),
	);
	writeFileSync(
		join(repository, "package.json"),
		JSON.stringify({ scripts: { build: "node build.mjs" } }),
	);
	writeFileSync(join(repository, ".gitignore"), "dist/\nreports/\n");

	const environment = {
		...process.env,
		TMPDIR: temporary,
		TMP: temporary,
		TEMP: temporary,
	};
	const run = (command, args, env = environment) =>
		spawnSync(command, args, { cwd: repository, encoding: "utf8", env });
	const git = (...args) => {
		const result = run("git", args);
		assert.equal(result.status, 0, result.stderr || result.error?.message);
		return result.stdout.trim();
	};
	git("init", "--quiet");
	const files = Object.fromEntries(
		[
			"dist",
			"dist/cloudballoon",
			"dist/cloudforest",
			"dist/cloudsoup",
			"dist/cloudsunset",
		].map((path) => [path + "/index.html", "Held"]),
	);
	const writeDelivery = (
		revisionName,
		deliveredFiles = files,
		fails = false,
	) => {
		writeFileSync(
			join(repository, "delivery.json"),
			JSON.stringify({ revisionName, files: deliveredFiles, fails }),
		);
	};
	const commit = (revisionName, deliveredFiles = files, fails = false) => {
		writeDelivery(revisionName, deliveredFiles, fails);
		git("add", ".");
		git(
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.test",
			"-c",
			"commit.gpgsign=false",
			"commit",
			"--quiet",
			"-m",
			revisionName,
		);
		return git("rev-parse", "HEAD");
	};
	const command = (options) =>
		run(
			process.execPath,
			[
				join(repository, "scripts/test/build-golden.mjs"),
				"compare",
				...options,
			],
			{
				...environment,
				BUILD_GOLDEN_RECEIPTS: join(scratch, "build-receipts.txt"),
			},
		);
	const compare = (base, candidate, ...options) =>
		command([
			`--base=${base}`,
			`--candidate=${candidate}`,
			`--scratch=${scratch}`,
			...options,
		]);
	return {
		folder,
		repository,
		scratch,
		temporary,
		files,
		writeDelivery,
		commit,
		run,
		command,
		compare,
	};
}

function assertComparison(result, base, candidate, differences) {
	assert.equal(
		result.status,
		Number(differences.length > 0),
		result.stderr || result.error?.message,
	);
	const lines = result.stdout.trim().split("\n");
	assert.equal(
		lines.at(-1),
		`build: ${differences.length} files differ between ${base} and ${candidate}`,
	);
	assert.deepEqual(
		lines.filter((line) => /^(added|changed|removed): /.test(line)).sort(),
		[...differences].sort(),
	);
}

describe("comparing committed builds", () => {
	it("equal delivered bytes from different commits compare equal", (t) => {
		const { commit, compare } = comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate");
		assertComparison(compare(base, candidate), base, candidate, []);
	});

	it("a changed committed file is named even when the working sources and stale distributions agree with the base", (t) => {
		const { repository, files, commit, compare, run, writeDelivery } =
			comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate", {
			...files,
			"dist/index.html": "Changed",
		});
		writeDelivery("Working sources", files);
		const stale = run(process.execPath, [join(repository, "build.mjs")]);
		assert.equal(stale.status, 0, stale.stderr || stale.error?.message);
		assert.equal(
			readFileSync(join(repository, "dist/index.html"), "utf8"),
			"Held",
		);

		assertComparison(compare(base, candidate), base, candidate, [
			"changed: site/index.html",
		]);
	});

	it("added and removed delivered files are both named", (t) => {
		const { files, commit, compare } = comparisonRepository(t);
		const base = commit("Base", {
			...files,
			"dist/cloudsunset/removed.html": "Removed",
		});
		const candidate = commit("Candidate", {
			...files,
			"dist/added.html": "Added",
		});
		assertComparison(compare(base, candidate), base, candidate, [
			"added: site/added.html",
			"removed: site/cloudsunset/removed.html",
		]);
	});

	it("a missing revision is named whether it is the base or candidate", (t) => {
		const { commit, compare } = comparisonRepository(t);
		const revision = commit("Available");
		const missing = "missing-revision";
		for (const [base, candidate] of [
			[revision, missing],
			[missing, revision],
		]) {
			const result = compare(base, candidate);
			assert.equal(result.status, 1, result.stderr || result.error?.message);
			assert.ok((result.stdout + result.stderr).includes(missing));
		}
		assertComparison(compare(revision, revision), revision, revision, []);
	});

	it("a revision whose build fails is named", (t) => {
		const { files, commit, compare } = comparisonRepository(t);
		const base = commit("Buildable");
		const candidate = commit("Unbuildable", files, true);
		const result = compare(base, candidate);
		assert.equal(result.status, 1, result.stderr || result.error?.message);
		assert.ok((result.stdout + result.stderr).includes(candidate));
		assertComparison(compare(base, base), base, base, []);
	});

	it("missing options and a relative scratch path are usage errors, not comparison failures", (t) => {
		const { scratch, commit, command, compare } = comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate");
		assertComparison(compare(base, candidate), base, candidate, []);

		const options = [
			`--base=${base}`,
			`--candidate=${candidate}`,
			`--scratch=${scratch}`,
		];
		for (const omitted of options) {
			const result = command(options.filter((option) => option !== omitted));
			assert.equal(result.status, 2, result.stderr || result.error?.message);
			assert.match(result.stdout + result.stderr, /usage:/i);
		}
		const relative = command([options[0], options[1], "--scratch=relative"]);
		assert.equal(
			relative.status,
			2,
			relative.stderr || relative.error?.message,
		);
		assert.match(relative.stdout + relative.stderr, /usage:/i);
	});

	for (const option of ["--labels", "--renames"]) {
		it(`refuses ${option} with exit 2 and usage naming neither withdrawn option`, (t) => {
			const { scratch, commit, compare } = comparisonRepository(t);
			const table = join(scratch, "moves.tsv");
			writeFileSync(table, "");
			const base = commit("Base");
			const candidate = commit("Candidate");
			assertComparison(compare(base, candidate), base, candidate, []);
			const refused = compare(
				base,
				candidate,
				option === "--renames" ? `${option}=${table}` : option,
			);
			const usage = (refused.stdout + refused.stderr)
				.split("\n")
				.find((line) => line.startsWith("usage:"));
			assert.deepEqual(
				{
					status: refused.status,
					usage: Boolean(usage),
					withdrawnOptions: usage?.match(/--(?:labels|renames)\b/g) ?? [],
				},
				{ status: 2, usage: true, withdrawnOptions: [] },
			);
		});
	}

	it("reports a heading-only stylesheet change and a path-only script change as changed bytes", (t) => {
		const { files, commit, compare } = comparisonRepository(t);
		const stylesheet = "dist/main.css";
		const script = "dist/main.js";
		const delivered = (path) => ({
			...files,
			[stylesheet]: `/* ---------- ${path}/panel.css ---------- */\na { color: red; }\n`,
			[script]: `// Built from ${path}/build.json; not edited by hand.\n(function () {})();\n`,
		});
		const base = commit("Base", delivered("src/old"));
		const equal = commit("Equal", delivered("src/old"));
		const candidate = commit("Candidate", delivered("src/new"));
		assertComparison(compare(base, equal), base, equal, []);
		assertComparison(compare(base, candidate), base, candidate, [
			"changed: site/main.css",
			"changed: site/main.js",
		]);
	});

	it("successful and failed comparisons leave the repository and temporary folder unchanged", (t) => {
		const { folder, repository, temporary, files, commit, compare } =
			comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const unbuildable = commit("Unbuildable", files, true);
		const listing = (path) => readdirSync(path, { recursive: true }).sort();
		const before = [
			readdirSync(folder).sort(),
			listing(repository),
			listing(temporary),
		];

		assertComparison(compare(base, candidate), base, candidate, []);
		assert.deepEqual(
			[readdirSync(folder).sort(), listing(repository), listing(temporary)],
			before,
		);
		const refused = compare(base, unbuildable);
		assert.equal(refused.status, 1, refused.stderr || refused.error?.message);
		assert.ok((refused.stdout + refused.stderr).includes(unbuildable));
		assert.deepEqual(
			[readdirSync(folder).sort(), listing(repository), listing(temporary)],
			before,
		);
	});

	it("a repeated comparison reuses builds by full commit identity even when addressed by abbreviated hashes", (t) => {
		const { scratch, commit, compare } = comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const receipts = () =>
			readFileSync(join(scratch, "build-receipts.txt"), "utf8")
				.trim()
				.split("\n")
				.sort();

		assertComparison(compare(base, candidate), base, candidate, []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
		assertComparison(compare(base, candidate), base, candidate, []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
		const abbreviated = compare(base.slice(0, 12), candidate.slice(0, 12));
		assert.equal(
			abbreviated.status,
			0,
			abbreviated.stderr || abbreviated.error?.message,
		);
		assert.match(
			abbreviated.stdout.trim().split("\n").at(-1),
			/^build: 0 files differ between /,
		);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
	});

	it("rebuilds cached commits when the rendering environment changes", (t) => {
		const { repository, scratch, temporary, commit, run } =
			comparisonRepository(t);
		const builder = join(repository, "build.mjs");
		writeFileSync(
			builder,
			readFileSync(builder, "utf8") +
				`\nif (process.env.SITE_REVIEW_ADDRESSES === '1') {
      writeFileSync('dist/index.html', revisionName);
    }\n`,
		);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const receiptPath = join(scratch, "build-receipts.txt");
		const environment = {
			...process.env,
			TMPDIR: temporary,
			TMP: temporary,
			TEMP: temporary,
			BUILD_GOLDEN_RECEIPTS: receiptPath,
		};
		const compare = (mode) =>
			run(
				process.execPath,
				[
					join(repository, "scripts/test/build-golden.mjs"),
					"compare",
					`--base=${base}`,
					`--candidate=${candidate}`,
					`--scratch=${scratch}`,
				],
				{ ...environment, SITE_REVIEW_ADDRESSES: mode },
			);
		const receipts = () =>
			readFileSync(receiptPath, "utf8").trim().split("\n").sort();
		assertComparison(compare("0"), base, candidate, []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
		assertComparison(compare("0"), base, candidate, []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
		assertComparison(compare("1"), base, candidate, [
			"changed: site/index.html",
		]);
		assert.deepEqual(receipts(), ["Base", "Base", "Candidate", "Candidate"]);
		assertComparison(compare("1"), base, candidate, [
			"changed: site/index.html",
		]);
		assert.deepEqual(receipts(), ["Base", "Base", "Candidate", "Candidate"]);
	});
});

function workingTreeComparison(t, additionalFiles = {}, prepare = () => {}) {
	const fixture = comparisonRepository(t);
	const { folder, repository, scratch, commit, command } = fixture;
	cpSync(
		new URL("build-golden/tree-build.mjs", import.meta.url),
		join(repository, "tree-build.mjs"),
	);
	writeFileSync(
		join(repository, "package.json"),
		JSON.stringify({ scripts: { build: "node tree-build.mjs" } }),
	);
	writeFileSync(
		join(repository, ".gitignore"),
		"dist/\nreports/\nsources/ignored.txt\n",
	);
	mkdirSync(join(repository, "sources"));
	writeFileSync(join(repository, "sources/change.txt"), "Held");
	writeFileSync(join(repository, "sources/remove.txt"), "Held");
	prepare(repository);
	const base = commit("Base", { ...fixture.files, ...additionalFiles });
	const tree = join(folder, "candidate");
	cpSync(repository, tree, { recursive: true });
	const options = [
		`--base=${base}`,
		`--candidate-tree=${tree}`,
		`--scratch=${scratch}`,
	];
	const compareTree = (...extra) => command([...options, ...extra]);
	const assertTreeComparison = (result, differences) =>
		assertComparison(result, base, "working tree " + tree, differences);
	return { ...fixture, base, tree, options, compareTree, assertTreeComparison };
}

function workingTreeSnapshot(tree, temporary) {
	const status = spawnSync(
		"git",
		["--no-optional-locks", "-C", tree, "status", "--porcelain"],
		{ encoding: "utf8" },
	);
	assert.equal(status.status, 0, status.stderr || status.error?.message);
	const files = readdirSync(tree, { recursive: true })
		.sort()
		.map((path) => {
			const absolute = join(tree, path);
			return [
				path,
				lstatSync(absolute).isDirectory() ? null : readFileSync(absolute),
			];
		});
	return {
		status: status.stdout,
		files,
		index: readFileSync(join(tree, ".git/index")),
		head: readFileSync(join(tree, ".git/HEAD")),
		temporary: readdirSync(temporary, { recursive: true }).sort(),
	};
}

describe("comparing a working tree with a committed build", () => {
	it("a working tree delivering equal bytes compares equal", (t) => {
		const { compareTree, assertTreeComparison } = workingTreeComparison(t);
		assertTreeComparison(compareTree(), []);
	});

	it("a tracked source edited without a commit changes the delivered file", (t) => {
		const { tree, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(join(tree, "sources/change.txt"), "Changed");
		assertTreeComparison(compareTree(), ["changed: site/change.txt"]);
	});

	it("an untracked source added without a commit adds the delivered file", (t) => {
		const { tree, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(join(tree, "sources/added.txt"), "Added");
		assertTreeComparison(compareTree(), ["added: site/added.txt"]);
	});

	it("a tracked source deleted without a commit removes the delivered file", (t) => {
		const { tree, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		rmSync(join(tree, "sources/remove.txt"));
		assertTreeComparison(compareTree(), ["removed: site/remove.txt"]);
	});

	it("an ignored source and a stale ignored distribution do not affect the comparison", (t) => {
		const { tree, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(join(tree, "sources/ignored.txt"), "Ignored");
		mkdirSync(join(tree, "dist"));
		writeFileSync(join(tree, "dist/index.html"), "Stale");
		writeFileSync(join(tree, "dist/stale.html"), "Stale");
		assertTreeComparison(compareTree(), []);
	});

	it("the candidate builds inside scratch and leaves its dirty tree, index, HEAD and temporary folder unchanged", (t) => {
		const { tree, scratch, temporary, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(join(tree, "sources/change.txt"), "Changed");
		writeFileSync(join(tree, "sources/added.txt"), "Added");
		const before = workingTreeSnapshot(tree, temporary);
		assert.match(before.status, / M sources\/change.txt/);
		assert.match(before.status, /\?\? sources\/added.txt/);
		assert.deepEqual(before.temporary, []);

		assertTreeComparison(compareTree(), [
			"added: site/added.txt",
			"changed: site/change.txt",
		]);
		assert.deepEqual(workingTreeSnapshot(tree, temporary), before);
		const locations = readFileSync(join(scratch, "build-locations.txt"), "utf8")
			.trim()
			.split("\n");
		assert.equal(locations.length, 2);
		for (const location of locations)
			assert.ok(location.startsWith(realpathSync(scratch) + sep), location);
	});

	it("each comparison rebuilds the working tree but reuses the committed base", (t) => {
		const { tree, scratch, compareTree, assertTreeComparison, files } =
			workingTreeComparison(t);
		const receipts = () =>
			readFileSync(join(scratch, "build-receipts.txt"), "utf8")
				.trim()
				.split("\n")
				.sort();
		writeFileSync(
			join(tree, "delivery.json"),
			JSON.stringify({ revisionName: "Candidate", files, fails: false }),
		);
		assertTreeComparison(compareTree(), []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);

		writeFileSync(join(tree, "sources/change.txt"), "Changed");
		assertTreeComparison(compareTree(), ["changed: site/change.txt"]);
		assert.deepEqual(receipts(), ["Base", "Candidate", "Candidate"]);
	});

	for (const [name, argumentsFor] of [
		[
			"both candidate forms",
			({ base, options }) => [...options, `--candidate=${base}`],
		],
		["neither candidate form", ({ options }) => [options[0], options[2]]],
		[
			"a relative working tree path",
			({ options }) => [options[0], "--candidate-tree=relative", options[2]],
		],
	]) {
		it(`refuses ${name} with usage naming both forms`, (t) => {
			const fixture = workingTreeComparison(t);
			const result = fixture.command(argumentsFor(fixture));
			assert.equal(result.status, 2, result.stderr || result.error?.message);
			const usage = (result.stdout + result.stderr)
				.split("\n")
				.find((line) => /usage:/i.test(line));
			assert.ok(usage);
			assert.match(usage, /--candidate=<revision>/);
			assert.match(usage, /--candidate-tree=/);
		});
	}

	it("refuses a folder that is not a Git working tree and names it", (t) => {
		const { folder, temporary, options, command } = workingTreeComparison(t);
		const nonRepository = join(folder, "not-a-repository");
		mkdirSync(nonRepository);
		const result = command([
			options[0],
			`--candidate-tree=${nonRepository}`,
			options[2],
		]);
		assert.equal(result.status, 1, result.stderr || result.error?.message);
		assert.ok((result.stdout + result.stderr).includes(nonRepository));
		assert.deepEqual(readdirSync(nonRepository), []);
		assert.deepEqual(readdirSync(temporary, { recursive: true }), []);
	});

	it("refuses an ignored source copy without building in its enclosing repository", (t) => {
		const { repository, commit, command } = comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const base = commit("Base");
		const tree = join(repository, "local-work/nested");
		const scratch = join(repository, "local-work/comparison");
		mkdirSync(tree, { recursive: true });
		for (const path of [
			"scripts",
			"package.json",
			"build.mjs",
			"delivery.json",
		]) {
			cpSync(join(repository, path), join(tree, path), { recursive: true });
		}
		const output = join(repository, "dist");
		assert.equal(existsSync(output), false);

		const result = command([
			`--base=${base}`,
			`--candidate-tree=${tree}`,
			`--scratch=${scratch}`,
		]);
		assert.equal(
			existsSync(output),
			false,
			"the enclosing repository must not build",
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.ok(result.stderr.includes(tree), result.stderr);
		assert.ok(result.stderr.includes(repository), result.stderr);
		assert.match(result.stderr, /not a Git working tree/);
	});

	it("refuses an empty Git candidate rather than running an enclosing package build", (t) => {
		const { repository, commit, command } = comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const base = commit("Base");
		const tree = join(repository, "local-work/empty");
		const scratch = join(repository, "local-work/comparison");
		mkdirSync(tree, { recursive: true });
		const initialized = spawnSync(
			"git",
			["-C", tree, "init", "--quiet", "--template="],
			{ encoding: "utf8" },
		);
		assert.equal(initialized.status, 0, initialized.stderr);
		const output = join(repository, "dist");
		assert.equal(existsSync(output), false);

		const result = command([
			`--base=${base}`,
			`--candidate-tree=${tree}`,
			`--scratch=${scratch}`,
		]);
		assert.equal(
			existsSync(output),
			false,
			"the enclosing package must not build",
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stderr, /package\.json/);
	});

	it("refuses a working tree whose sources cannot build, names it and leaves the tree unchanged", (t) => {
		const { tree, files, temporary, compareTree } = workingTreeComparison(t);
		writeFileSync(
			join(tree, "delivery.json"),
			JSON.stringify({ revisionName: "Unbuildable", files, fails: true }),
		);
		const before = workingTreeSnapshot(tree, temporary);
		const result = compareTree();
		assert.equal(result.status, 1, result.stderr || result.error?.message);
		assert.ok((result.stdout + result.stderr).includes(tree));
		assert.deepEqual(workingTreeSnapshot(tree, temporary), before);
	});

	it("refuses scratch inside the candidate tree without creating that folder", (t) => {
		const { tree, temporary, options, command } = workingTreeComparison(t);
		const before = workingTreeSnapshot(tree, temporary);
		const inside = join(tree, "inside");
		const result = command([options[0], options[1], `--scratch=${inside}`]);
		assert.equal(result.status, 1, result.stderr || result.error?.message);
		assert.ok((result.stdout + result.stderr).includes(inside));
		assert.deepEqual(workingTreeSnapshot(tree, temporary), before);
	});
});

describe("comparison scratch placement", () => {
	it("accepts linked ignored comparison scratch and refuses linked unignored scratch", (t) => {
		const { repository, folder, commit, run } = comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const linked = join(folder, "linked-repository");
		symlinkSync(repository, linked, "dir");
		const temporary = join(linked, "local-work");
		mkdirSync(temporary);
		const environment = {
			...process.env,
			TMPDIR: temporary,
			TMP: temporary,
			TEMP: temporary,
		};
		const compare = (scratch) =>
			run(
				process.execPath,
				[
					join(linked, "scripts/test/build-golden.mjs"),
					"compare",
					`--base=${base}`,
					`--candidate=${candidate}`,
					`--scratch=${scratch}`,
				],
				environment,
			);
		const refused = join(linked, "included");
		const refusal = compare(refused);
		assert.equal(refusal.status, 1, refusal.stdout + refusal.stderr);
		assert.ok(refusal.stderr.includes(refused));
		assert.equal(lstatSync(refused, { throwIfNoEntry: false }), undefined);
		const lawful = join(temporary, "comparison");
		assertComparison(compare(lawful), base, candidate, []);
		assert.ok(readdirSync(lawful).length > 0);
	});

	it("accepts Git-ignored comparison scratch beneath the session temporary folder", (t) => {
		const { repository, commit, run } = comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const temporary = join(repository, "local-work");
		mkdirSync(temporary);
		const environment = {
			...process.env,
			TMPDIR: temporary,
			TMP: temporary,
			TEMP: temporary,
		};
		const compare = (scratch) =>
			run(
				process.execPath,
				[
					join(repository, "scripts/test/build-golden.mjs"),
					"compare",
					`--base=${base}`,
					`--candidate=${candidate}`,
					`--scratch=${scratch}`,
				],
				environment,
			);
		const refused = join(repository, "included");
		const refusal = compare(refused);
		assert.equal(refusal.status, 1, refusal.stdout + refusal.stderr);
		assert.ok(refusal.stderr.includes(refused));
		assertComparison(
			compare(join(temporary, "comparison")),
			base,
			candidate,
			[],
		);
	});

	it("accepts ignored repository scratch and names each refused location without creating it", (t) => {
		const { repository, folder, temporary, commit, run } =
			comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const tree = join(folder, "candidate");
		cpSync(repository, tree, { recursive: true });
		const command = (candidateOption, scratch) =>
			run(process.execPath, [
				join(repository, "scripts/test/build-golden.mjs"),
				"compare",
				`--base=${base}`,
				candidateOption,
				`--scratch=${scratch}`,
			]);
		const lawful = join(repository, "local-work", "comparison");
		const unignored = join(repository, "included");
		const systemTemporary = join(temporary, "comparison");
		const candidateSource = join(tree, "included");
		const scratchPath = join("repository", "local-work", "comparison");
		const snapshot = () =>
			readdirSync(folder, { recursive: true })
				.sort()
				.filter(
					(path) =>
						path !== join("repository", "local-work") &&
						path !== scratchPath &&
						!path.startsWith(scratchPath + sep),
				)
				.map((path) => [
					path,
					lstatSync(join(folder, path)).isDirectory()
						? null
						: readFileSync(join(folder, path)),
				]);
		const before = snapshot();
		const accepted = command(`--candidate=${candidate}`, lawful);
		const acceptedTree = command(`--candidate-tree=${repository}`, lawful);
		const refused = [
			[unignored, command(`--candidate=${candidate}`, unignored)],
			[systemTemporary, command(`--candidate=${candidate}`, systemTemporary)],
			[candidateSource, command(`--candidate-tree=${tree}`, candidateSource)],
		];
		assert.deepEqual(snapshot(), before);
		assert.deepEqual(
			[
				{ path: lawful, status: accepted.status },
				{ path: lawful, status: acceptedTree.status },
				...refused.map(([path, result]) => ({
					path,
					status: result.status,
					named: (result.stdout + result.stderr).includes(path),
				})),
			],
			[
				{ path: lawful, status: 0 },
				{ path: lawful, status: 0 },
				{ path: unignored, status: 1, named: true },
				{ path: systemTemporary, status: 1, named: true },
				{ path: candidateSource, status: 1, named: true },
			],
		);
		assertComparison(accepted, base, candidate, []);
		assertComparison(acceptedTree, base, "working tree " + repository, []);
		assert.ok(readdirSync(lawful).length > 0);
		for (const [path, result] of refused) {
			assert.equal(result.status, 1, result.stderr);
			assert.ok((result.stdout + result.stderr).includes(path), result.stderr);
		}
	});
});

describe("missing delivered members", () => {
	it("names every removed file even when the candidate omits an entire product directory", (t) => {
		const { files, commit, compare } = comparisonRepository(t);
		const held = {
			...files,
			"dist/cloudsunset/other.html": "Held",
			"dist/other.html": "Held",
		};
		const base = commit("Base", held);
		const equal = commit("Equal", held);
		const delivered = { ...files };
		delete delivered["dist/cloudsunset/index.html"];
		const candidate = commit("Candidate", delivered);

		assertComparison(compare(base, equal), base, equal, []);
		assertComparison(compare(base, candidate), base, candidate, [
			"removed: site/other.html",
			"removed: site/cloudsunset/index.html",
			"removed: site/cloudsunset/other.html",
		]);
	});
});

function observedBuild(fixture) {
	const { repository } = fixture;
	cpSync(
		new URL("build-golden/observed-build.mjs", import.meta.url),
		join(repository, "observed-build.mjs"),
	);
	writeFileSync(
		join(repository, "package.json"),
		JSON.stringify({ scripts: { build: "node observed-build.mjs" } }),
	);
}

describe("opaque delivered bytes", () => {
	it("distinguishes binary bytes with the same UTF-8 decoding", (t) => {
		const fixture = comparisonRepository(t);
		const { repository, commit, compare } = fixture;
		observedBuild(fixture);
		const binary = join(repository, "picture.bin");
		const held = Buffer.from([0x80, 0x00]);
		const changed = Buffer.from([0x81, 0x00]);
		assert.equal(held.toString("utf8"), changed.toString("utf8"));
		assert.notDeepEqual(held, changed);
		writeFileSync(binary, held);
		const base = commit("Base");
		const equal = commit("Equal");
		writeFileSync(binary, changed);
		const candidate = commit("Changed");
		assertComparison(compare(base, equal), base, equal, []);
		assertComparison(compare(base, candidate), base, candidate, [
			"changed: site/picture.bin",
		]);
	});
});

describe("comparison scope and lifecycle", () => {
	it("retains a tracked source that becomes ignored but excludes an untracked ignored neighbor", (t) => {
		const { tree, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(join(tree, ".gitignore"), "dist/\nreports/\nsources/*.txt\n");
		writeFileSync(join(tree, "sources/change.txt"), "Changed");
		writeFileSync(join(tree, "sources/ignored.txt"), "Ignored");
		assertTreeComparison(compareTree(), ["changed: site/change.txt"]);
	});

	it("refuses an ignored scratch folder with a tracked member while accepting its ignored neighbor", (t) => {
		const { repository, temporary, commit, run } = comparisonRepository(t);
		writeFileSync(
			join(repository, ".gitignore"),
			"dist/\nreports/\nlocal-work/\n",
		);
		const refused = join(repository, "local-work", "tracked");
		const lawful = join(repository, "local-work", "untracked");
		mkdirSync(refused, { recursive: true });
		writeFileSync(join(refused, "held.txt"), "Held");
		const add = run("git", [
			"add",
			"--force",
			"--",
			"local-work/tracked/held.txt",
		]);
		assert.equal(add.status, 0, add.stderr);
		const base = commit("Base");
		const candidate = commit("Candidate");
		const command = (scratch) =>
			run(process.execPath, [
				join(repository, "scripts/test/build-golden.mjs"),
				"compare",
				`--base=${base}`,
				`--candidate=${candidate}`,
				`--scratch=${scratch}`,
			]);

		assertComparison(command(lawful), base, candidate, []);
		const before = workingTreeSnapshot(repository, temporary);
		const result = command(refused);
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stderr, /Git-ignored and outside tracked files/);
		assert.ok(result.stderr.includes(refused), result.stderr);
		assert.deepEqual(workingTreeSnapshot(repository, temporary), before);
	});

	it("keeps committed-build subprocess temporary and npm cache write destinations inside scratch", (t) => {
		const fixture = comparisonRepository(t);
		const { scratch, temporary, commit, compare } = fixture;
		observedBuild(fixture);
		const base = commit("Base");
		const candidate = commit("Candidate");
		assertComparison(compare(base, candidate), base, candidate, []);
		const destinations = readFileSync(
			join(scratch, "build-destinations.jsonl"),
			"utf8",
		)
			.trim()
			.split("\n")
			.map(JSON.parse);
		assert.equal(destinations.length, 2);
		for (const row of destinations) {
			for (const field of ["temporary", "TMPDIR", "TMP", "TEMP", "cache"]) {
				assert.ok(
					[scratch, realpathSync(scratch)].some((path) =>
						row[field]?.startsWith(path + sep),
					),
					`${field}: ${row[field]}`,
				);
			}
		}
		assert.deepEqual(readdirSync(temporary), []);
	});

	it("stores both committed builds under their full commit hashes even with abbreviated inputs", (t) => {
		const { scratch, commit, compare } = comparisonRepository(t);
		const base = commit("Base");
		const candidate = commit("Candidate");
		assertComparison(
			compare(base.slice(0, 12), candidate.slice(0, 12)),
			base.slice(0, 12),
			candidate.slice(0, 12),
			[],
		);
		assert.deepEqual(
			readdirSync(scratch).sort(),
			[base, candidate, "build-receipts.txt"].sort(),
		);
		for (const revision of [base, candidate]) {
			assert.equal(
				JSON.parse(readFileSync(join(scratch, revision, "golden.json"), "utf8"))
					.revision,
				revision,
			);
		}
	});

	it("rebuilds an unchanged candidate working tree on every call without rebuilding the base", (t) => {
		const { tree, scratch, files, compareTree, assertTreeComparison } =
			workingTreeComparison(t);
		writeFileSync(
			join(tree, "delivery.json"),
			JSON.stringify({ revisionName: "Candidate", files, fails: false }),
		);
		const receipts = () =>
			readFileSync(join(scratch, "build-receipts.txt"), "utf8")
				.trim()
				.split("\n")
				.sort();
		assertTreeComparison(compareTree(), []);
		assert.deepEqual(receipts(), ["Base", "Candidate"]);
		assertTreeComparison(compareTree(), []);
		assert.deepEqual(receipts(), ["Base", "Candidate", "Candidate"]);
	});

	it("strict refuses a missing golden and report accepts an equal build with the legacy messages", (t) => {
		const { repository, commit, run } = comparisonRepository(t);
		const revision = commit("Accepted");
		const command = (action) =>
			run(process.execPath, [
				join(repository, "scripts/test/build-golden.mjs"),
				action,
			]);
		const assertReport = (result, status, message) => {
			assert.equal(result.status, status, result.stderr);
			assert.equal(result.stdout.trim(), message);
		};
		assertReport(command("strict"), 1, "build: no golden saved");
		assertReport(command("report"), 0, "build: no golden saved");
		assertReport(
			command("save"),
			0,
			`build: 5 files saved for the golden of ${revision}`,
		);
		const build = run(process.execPath, [join(repository, "build.mjs")]);
		assert.equal(build.status, 0, build.stderr);
		assertReport(
			command("strict"),
			0,
			`build: 0 files differ from the golden of ${revision}`,
		);
		assertReport(
			command("report"),
			0,
			`build: 0 files differ from the golden of ${revision}`,
		);
	});
});
