import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { GOLDEN_FILE_OPERATIONS } from "../../../../run/build-golden/build-golden.mjs";
import { readBuiltFiles } from "../../../../run/build-golden/read-golden-receipts.mjs";
import { GOLDEN_SETTINGS } from "../../../../run/build-golden/settings.mjs";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";
import {
	DISTRIBUTION,
	prepareGoldenValues,
} from "./fixtures/golden-values.mjs";

const LABELS_RENAMES_PATTERN = /--(?:labels|renames)/;
const USAGE_BASE_CANDIDATE_TREE_SCRATCH_PATTERN =
	/usage:.*--base=.*\(--candidate=.*\|--candidate-tree=.*\).*--scratch=/;
const TRAILING_SAVE_STRICT_REPORT_PATTERN = /<save\|strict\|report>$/;
const TRAILING_BUILD_FAILED_PATTERN = /build failed$/;
const LEADING_BUILD_GOLDEN_MISSING_REVISION_PATTERN =
	/^build golden: missing-revision:/;
const REQUIRES_GIT_WORKING_TREE_PATTERN = /requires a Git working tree/;
const MISSING_PACKAGE_JSON_PATTERN = /missing package\.json/;
const EXTERNAL_BUILD_SYMLINK_PATTERN =
	/linked\.mjs: symbolic link outside the build copy$/;
const UNSAFE_COMPARISON_SCRATCH_PATTERN =
	/comparison scratch must be Git-ignored and outside tracked files/;
const SCRATCH_MUST_BE_GIT_IGNORED_PATTERN = /scratch must be Git-ignored/;
const SYSTEM_TEMP_SCRATCH_REFUSAL_PATTERN =
	/scratch must be separate from the system temporary folder/;

const expectComparison = (result, [base, candidate], changes = []) => {
	assert.equal(result.status, Number(changes.length > 0), result.stderr);
	assert.deepEqual(result.problems, []);
	assert.deepEqual(result.lines, [
		...changes,
		`build: ${changes.length} files differ between ${base} and ${candidate}`,
	]);
};
const expectWorking = ([fixture, result], base, changes = []) =>
	expectComparison(
		result,
		[base, `working tree ${fixture.candidate}`],
		changes,
	);
const expectUsage = (result) => {
	assert.equal(result.status, 2, result.stderr);
	assert.match(result.stderr, USAGE_BASE_CANDIDATE_TREE_SCRATCH_PATTERN);
	assert.deepEqual(result.lines, []);
};
const stableComparison = () => {
	const values = prepareGoldenValues();
	const base = values.commit("Base");
	const candidate = values.commit("Candidate");
	return { values, base, candidate };
};
const mutateCandidate = (fixture, file, bytes) =>
	fixture.put(join(fixture.candidate, file), bytes);

const expectRefusedTree = (values, { base, tree }, builds) => {
	const held = values.rootSnapshot();
	const refused = values.compareTree(base, { tree });
	assert.equal(refused.status, 1);
	assert.ok(refused.stderr.includes(tree), refused.stderr);
	assert.deepEqual(
		values.builds.map(({ name }) => name),
		builds,
	);
	assert.deepEqual(values.rootSnapshot(), held);
	return refused.stderr;
};

it("walks a prepared delivery through the command's filesystem bindings", (t) => {
	const root = reportFixture(t, "frames");
	GOLDEN_FILE_OPERATIONS.mkdirSync(join(root, "delivered"));
	GOLDEN_FILE_OPERATIONS.writeFileSync(
		join(root, "delivered/index.html"),
		"<p>Example</p>",
	);
	const files = readBuiltFiles(root, true, {
		roots: { site: "delivered" },
		files: GOLDEN_FILE_OPERATIONS,
	});
	assert.deepEqual(
		files.map(({ distribution, path, type }) => [distribution, path, type]),
		[["site", "index.html", "file"]],
	);
});

it("rejects unknown and extra actions before reading any Git state", () => {
	const ready = prepareGoldenValues();
	for (const args of [["unknown"], ["save", "extra"]]) {
		const result = ready.run(args);
		assert.equal(result.status, 2);
		assert.match(result.stderr, TRAILING_SAVE_STRICT_REPORT_PATTERN);
		assert.deepEqual(result.lines, []);
	}
	assert.deepEqual(ready.gitCalls, []);
});

const holdPreviousGolden = (ready) => {
	const saved = join(ready.root, GOLDEN_SETTINGS.goldenPath);
	ready.put(saved, "previous receipt");
	return () => ready.readFileSync(saved, "utf8");
};

for (const [statusOutput, problem, builds] of [
	[[" M sources/index.html\n"], "commit the accepted sources before saving", 0],
	[
		["", " M sources/index.html\n"],
		"accepted sources changed during the build",
		1,
	],
]) {
	it(`protects the golden when it must ${problem}`, () => {
		const ready = prepareGoldenValues({ statusOutput });
		ready.commit("Accepted");
		const readGolden = holdPreviousGolden(ready);

		const result = ready.run(["save"]);
		assert.equal(result.status, 1);
		assert.equal(result.stderr, `build golden: ${problem}`);
		assert.equal(ready.builds.length, builds);
		assert.equal(readGolden(), "previous receipt");
	});
}

it("keeps the previous golden when the accepted build fails", () => {
	const ready = prepareGoldenValues();
	ready.commit("Unbuildable", DISTRIBUTION, { fails: true });
	const readGolden = holdPreviousGolden(ready);

	const result = ready.run(["save"]);
	assert.equal(result.status, 1);
	assert.match(result.stderr, TRAILING_BUILD_FAILED_PATTERN);
	assert.equal(readGolden(), "previous receipt");
});

it("replaces a previous golden with the accepted revision and its files", () => {
	const ready = prepareGoldenValues();
	const first = ready.commit("First");
	const initial = ready.run(["save"]);
	assert.equal(initial.status, 0);
	assert.deepEqual(initial.lines, [
		`build: 5 files saved for the golden of ${first}`,
	]);
	const saved = join(ready.root, GOLDEN_SETTINGS.goldenPath);
	const before = JSON.parse(ready.readFileSync(saved, "utf8"));
	assert.equal(before.revision, first);
	const second = ready.commit("Second", {
		...DISTRIBUTION,
		"dist/extra.html": "New page",
	});
	const replacement = ready.run(["save"]);
	assert.equal(replacement.status, 0);
	assert.deepEqual(replacement.lines, [
		`build: 6 files saved for the golden of ${second}`,
	]);

	const after = JSON.parse(ready.readFileSync(saved, "utf8"));
	assert.equal(after.revision, second);
	assert.deepEqual(
		after.files
			.filter(({ path }) => path === "extra.html")
			.map(({ type }) => type),
		["file"],
	);
	assert.equal(after.files.length, before.files.length + 1);
});

it("reports differences and a missing golden without failing test mode", () => {
	const ready = prepareGoldenValues();
	const revision = ready.commit("Accepted");
	ready.restoreTree(revision, ready.root);
	ready.buildLocal(ready.root);
	assert.equal(ready.run(["strict"]).status, 1);
	const missing = ready.run(["report"]);
	assert.equal(missing.status, 0);
	assert.deepEqual(missing.lines, ["build: no golden saved"]);

	assert.equal(ready.run(["save"]).status, 0);
	ready.put(join(ready.root, "dist/index.html"), "Changed");
	const strict = ready.run(["strict"]);
	assert.equal(strict.status, 1);
	assert.ok(strict.lines.includes("changed: site/index.html"));
	const report = ready.run(["report"]);
	assert.equal(report.status, 0);
	assert.deepEqual(report.lines, [
		`build: 1 files differ from the golden of ${revision}`,
	]);
});

it("strict refuses a missing golden and report accepts an equal build with the legacy messages", () => {
	const ready = prepareGoldenValues();
	const revision = ready.commit("Accepted");
	ready.restoreTree(revision, ready.root);
	ready.buildLocal(ready.root);
	const strict = ready.run(["strict"]);
	assert.equal(strict.status, 1);
	assert.deepEqual(strict.lines, ["build: no golden saved"]);
	assert.equal(ready.run(["save"]).status, 0);
	const report = ready.run(["report"]);
	assert.equal(report.status, 0);
	assert.deepEqual(report.lines, [
		`build: 0 files differ from the golden of ${revision}`,
	]);
});

it("saves and compares the build of a committed site below the repository root", () => {
	const root = "/golden-repository/src/site";
	const sourcePrefix = "src/site/";
	const values = prepareGoldenValues({
		root,
		repository: "/golden-repository",
		sourcePrefix,
	});
	const revision = values.commit("Accepted");
	assert.deepEqual(values.run(["save"]).lines, [
		`build: 5 files saved for the golden of ${revision}`,
	]);
	const archive = values.gitCalls.find(({ args }) => args[0] === "archive");
	assert.equal(archive.folder, "/golden-repository");
	assert.equal(archive.args[2], `${revision}:src/site`);
	values.restoreTree(revision, root);
	values.buildLocal(root);
	assert.deepEqual(values.run(["strict"]).lines, [
		`build: 0 files differ from the golden of ${revision}`,
	]);
});

it("equal delivered bytes from different commits compare equal", () => {
	const { values, base, candidate } = stableComparison();
	assert.notEqual(candidate, base);
	expectComparison(values.compare(base, candidate), [base, candidate]);
});

it("a changed committed file is named even when the working sources and stale distributions agree with the base", () => {
	const values = prepareGoldenValues();
	const base = values.commit("Base");
	const candidate = values.commit("Candidate", {
		...DISTRIBUTION,
		"dist/cloudsoup/index.html": "Changed",
	});
	values.restoreTree(base, values.root);
	values.buildLocal(values.root);
	const held = values.rootSnapshot();
	expectComparison(
		values.compare(base, candidate),
		[base, candidate],
		["changed: site/cloudsoup/index.html"],
	);
	assert.deepEqual(values.rootSnapshot(), held);
});

it("added and removed delivered files are both named", () => {
	const values = prepareGoldenValues();
	const base = values.commit("Base", {
		...DISTRIBUTION,
		"dist/retired.html": "Retired",
	});
	const candidate = values.commit("Candidate", {
		...DISTRIBUTION,
		"dist/added.html": "Added",
	});
	expectComparison(
		values.compare(base, candidate),
		[base, candidate],
		["added: site/added.html", "removed: site/retired.html"],
	);
});

it("a missing revision is named whether it is the base or candidate", () => {
	const values = prepareGoldenValues();
	const revision = values.commit("Available");
	const missing = "missing-revision";
	for (const [base, candidate] of [
		[missing, revision],
		[revision, missing],
	]) {
		const result = values.compare(base, candidate);
		assert.equal(result.status, 1);
		assert.match(result.stderr, LEADING_BUILD_GOLDEN_MISSING_REVISION_PATTERN);
		assert.deepEqual(result.lines, []);
	}
});

it("a revision whose build fails is named", () => {
	const values = prepareGoldenValues();
	const base = values.commit("Buildable");
	const candidate = values.commit("Unbuildable", DISTRIBUTION, { fails: true });
	const result = values.compare(base, candidate);
	assert.equal(result.status, 1);
	assert.equal(result.stderr, `build golden: ${candidate}: build failed`);
	assert.deepEqual(values.readdirSync(values.scratch), [base]);
});

it("missing options and a relative scratch path are usage errors, not comparison failures", () => {
	const { values, base, candidate } = stableComparison();
	const options = [
		`--base=${base}`,
		`--candidate=${candidate}`,
		`--scratch=${values.scratch}`,
	];
	for (const omitted of options)
		expectUsage(
			values.run([
				"compare",
				...options.filter((option) => option !== omitted),
			]),
		);
	expectUsage(
		values.run(["compare", options[0], options[1], "--scratch=relative"]),
	);
	assert.deepEqual(values.gitCalls, []);
});

for (const option of ["--labels", "--renames"]) {
	it(`refuses ${option} with exit 2 and usage naming neither withdrawn option`, () => {
		const { values, base, candidate } = stableComparison();
		const result = values.run([
			"compare",
			`--base=${base}`,
			`--candidate=${candidate}`,
			`--scratch=${values.scratch}`,
			`${option}=table.tsv`,
		]);
		expectUsage(result);
		assert.doesNotMatch(result.stderr, LABELS_RENAMES_PATTERN);
		assert.deepEqual(values.gitCalls, []);
	});
}

it("reports a heading-only stylesheet change and a path-only script change as changed bytes", () => {
	const values = prepareGoldenValues();
	const delivered = (path) => ({
		...DISTRIBUTION,
		"dist/main.css": `/* ${path} */\na{color:green}`,
		"dist/main.js": `const origin = '${path}';`,
	});
	const base = values.commit("Base", delivered("src/old"));
	const equal = values.commit("Equal", delivered("src/old"));
	const candidate = values.commit("Candidate", delivered("src/new"));
	expectComparison(values.compare(base, equal), [base, equal]);
	expectComparison(
		values.compare(base, candidate),
		[base, candidate],
		["changed: site/main.css", "changed: site/main.js"],
	);
});

it("successful and failed comparisons leave the repository and temporary folder unchanged", () => {
	const { values, base, candidate } = stableComparison();
	const failed = values.commit("Unbuildable", DISTRIBUTION, { fails: true });
	values.restoreTree(base, values.root);
	values.put(join(values.temp, "keep"), "temporary notice");
	const root = values.rootSnapshot();
	const temporary = values.snapshot(values.temp);
	expectComparison(values.compare(base, candidate), [base, candidate]);
	assert.equal(values.compare(base, failed).status, 1);
	assert.deepEqual(values.rootSnapshot(), root);
	assert.deepEqual(values.snapshot(values.temp), temporary);
	assert.equal(values.readdirSync(values.scratch).length, 2);
});

it("a repeated comparison reuses builds by full commit identity even when addressed by abbreviated hashes", () => {
	const { values, base, candidate } = stableComparison();
	expectComparison(values.compare(base, candidate), [base, candidate]);
	const labels = [base.slice(0, 12), candidate.slice(0, 12)];
	expectComparison(values.compare(...labels), labels);
	assert.deepEqual(
		values.builds.map(({ name }) => name),
		["Base", "Candidate"],
	);
	assert.deepEqual(values.cache(base).revision, base);
	assert.deepEqual(values.cache(candidate).revision, candidate);
});

it("rebuilds cached commits when the rendering environment changes", () => {
	const { values, base, candidate } = stableComparison();
	values.environment.SITE_REVIEW_ADDRESSES = "0";
	expectComparison(values.compare(base, candidate), [base, candidate]);
	const earlier = values.cache(base).buildIdentity;
	values.environment.SITE_REVIEW_ADDRESSES = "1";
	expectComparison(values.compare(base, candidate), [base, candidate]);
	assert.deepEqual(
		values.builds.map(({ name, environment }) => [
			name,
			environment.SITE_REVIEW_ADDRESSES,
		]),
		[
			["Base", "0"],
			["Candidate", "0"],
			["Base", "1"],
			["Candidate", "1"],
		],
	);
	assert.notEqual(values.cache(base).buildIdentity, earlier);
});

it("a working tree delivering equal bytes compares equal", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	expectWorking([values, values.compareTree(base)], base);
});

it("a tracked source edited without a commit changes the delivered file", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	mutateCandidate(values, "sources/held.txt", "Edited");
	expectWorking([values, values.compareTree(base)], base, [
		"changed: site/held.txt",
	]);
});

it("an untracked source added without a commit adds the delivered file", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	mutateCandidate(values, "sources/new.txt", "Added");
	expectWorking([values, values.compareTree(base)], base, [
		"added: site/new.txt",
	]);
});

it("a tracked source deleted without a commit removes the delivered file", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	values.put(join(values.candidate, "sources/transient.txt"), "");
	values.rmSync(join(values.candidate, "sources/held.txt"));
	values.rmSync(join(values.candidate, "sources/transient.txt"));
	expectWorking([values, values.compareTree(base)], base, [
		"removed: site/held.txt",
	]);
});

it("an ignored source and a stale ignored distribution do not affect the comparison", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	values.ignored.get(values.candidate).push("sources/local.txt");
	mutateCandidate(values, "sources/local.txt", "Untracked");
	mutateCandidate(values, "dist/cloudsoup/index.html", "Stale");
	expectWorking([values, values.compareTree(base)], base);
	assert.ok(
		values.copies.every(
			([name]) =>
				!(name.endsWith("sources/local.txt") || name.includes("/dist/")),
		),
	);
});

it("the candidate builds inside scratch and leaves its dirty tree, index, HEAD and temporary folder unchanged", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	mutateCandidate(values, "sources/held.txt", "Edited");
	values.put(join(values.temp, "notice"), "keep");
	const snapshot = values.snapshot(values.candidate);
	const temporary = values.snapshot(values.temp);
	const tracked = [...values.tracked.get(values.candidate)];
	expectWorking([values, values.compareTree(base)], base, [
		"changed: site/held.txt",
	]);
	assert.deepEqual(values.snapshot(values.candidate), snapshot);
	assert.deepEqual(values.snapshot(values.temp), temporary);
	assert.deepEqual([...values.tracked.get(values.candidate)], tracked);
	for (const build of values.builds)
		assert.ok(build.cwd.startsWith(`${values.scratch}/`));
	assert.ok(
		values.gitCalls.every(
			({ args }) => !["add", "commit", "checkout"].includes(args[0]),
		),
	);
});

it("each comparison rebuilds the working tree but reuses the committed base", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	expectWorking([values, values.compareTree(base)], base);
	mutateCandidate(values, "sources/held.txt", "Edited again");
	expectWorking([values, values.compareTree(base)], base, [
		"changed: site/held.txt",
	]);
	assert.equal(values.builds.length, 3);
	assert.deepEqual(values.readdirSync(values.scratch), [base]);
});

for (const [name, candidateOptions] of [
	[
		"both candidate forms",
		(values, base) => [
			`--candidate=${base}`,
			`--candidate-tree=${values.candidate}`,
		],
	],
	["neither candidate form", () => []],
	["a relative working tree path", () => ["--candidate-tree=relative"]],
]) {
	it(`refuses ${name} with usage naming both forms`, () => {
		const { values, base } = stableComparison();
		expectUsage(
			values.run([
				"compare",
				`--base=${base}`,
				`--scratch=${values.scratch}`,
				...candidateOptions(values, base),
			]),
		);
		assert.deepEqual(values.gitCalls, []);
	});
}

it("refuses a folder that is not a Git working tree and names it", () => {
	const { values, base } = stableComparison();
	const tree = "/not-a-repository";
	values.mkdirSync(tree);
	const refused = values.compareTree(base, { tree });
	assert.equal(refused.status, 1);
	assert.ok(refused.stderr.includes(tree), refused.stderr);
	assert.match(refused.stderr, REQUIRES_GIT_WORKING_TREE_PATTERN);
	assert.equal(values.existsSync(values.scratch), false);
});

it("refuses an ignored source copy without building in its enclosing repository", () => {
	const { values, base } = stableComparison();
	const tree = join(values.root, "local-work/nested");
	values.restoreTree(base, tree);
	expectRefusedTree(values, { base, tree }, []);
});

it("refuses an empty Git candidate rather than running an enclosing package build", () => {
	const { values, base } = stableComparison();
	const tree = join(values.root, "local-work/empty");
	values.restoreTree(base, values.root);
	values.mkdirSync(tree, { recursive: true });
	values.candidates.set(tree, values.root);
	const diagnostic = expectRefusedTree(values, { base, tree }, ["Base"]);
	assert.match(diagnostic, MISSING_PACKAGE_JSON_PATTERN);
});

it("refuses a working tree whose sources cannot build, names it and leaves the tree unchanged", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	const failure = values.commit("Broken work tree", DISTRIBUTION, {
		fails: true,
	});
	values.restoreTree(failure);
	const held = values.snapshot(values.candidate);
	const refused = values.compareTree(base);
	assert.equal(refused.status, 1);
	assert.equal(
		refused.stderr,
		`build golden: ${values.candidate}: build failed`,
	);
	assert.deepEqual(values.snapshot(values.candidate), held);
	assert.deepEqual(values.readdirSync(values.scratch), [base]);
});

it("refuses a candidate link outside its build copy before copying it", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	const path = "linked.mjs";
	const link = join(values.candidate, path);
	values.tracked.get(values.candidate).add(path);
	values.symlinkSync(join(values.root, "other.mjs"), link);
	const held = values.snapshot(values.candidate);
	const result = values.compareTree(base);
	assert.equal(result.status, 1);
	assert.match(result.stderr, EXTERNAL_BUILD_SYMLINK_PATTERN);
	assert.ok(values.copies.every(([from]) => from !== link));
	assert.deepEqual(values.snapshot(values.candidate), held);
	assert.deepEqual(values.readdirSync(values.scratch), [base]);
});

it("refuses scratch inside the candidate tree without creating that folder", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	const folder = join(values.candidate, "inside");
	const before = values.snapshot(values.candidate);
	const refused = values.compareTree(base, { folder });
	assert.equal(refused.status, 1);
	assert.match(refused.stderr, UNSAFE_COMPARISON_SCRATCH_PATTERN);
	assert.ok(refused.stderr.includes(folder));
	assert.equal(values.existsSync(folder), false);
	assert.deepEqual(values.snapshot(values.candidate), before);
});

it("accepts linked ignored comparison scratch and refuses linked unignored scratch", () => {
	const { values, base, candidate } = stableComparison();
	const alias = "/linked-repository";
	values.aliases.set(alias, values.root);
	const blocked = join(alias, "included");
	const accepted = join(alias, "local-work/comparison");
	const refused = values.compare(base, candidate, blocked);
	assert.equal(refused.status, 1);
	assert.ok(refused.stderr.includes(blocked));
	assert.match(refused.stderr, SCRATCH_MUST_BE_GIT_IGNORED_PATTERN);
	assert.equal(values.existsSync(blocked), false);
	expectComparison(values.compare(base, candidate, accepted), [
		base,
		candidate,
	]);
	assert.deepEqual(values.cache(base, accepted).revision, base);
});

it("accepts Git-ignored comparison scratch beneath the session temporary folder", () => {
	const { values, base, candidate } = stableComparison();
	values.environment.TMPDIR = join(values.root, "local-work");
	const folder = join(values.environment.TMPDIR, "comparison");
	expectComparison(values.compare(base, candidate, folder), [base, candidate]);
	const refused = values.compare(
		base,
		candidate,
		join(values.root, "included"),
	);
	assert.equal(refused.status, 1);
	assert.match(refused.stderr, SCRATCH_MUST_BE_GIT_IGNORED_PATTERN);
});

it("accepts ignored repository scratch and names each refused location without creating it", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	const candidate = values.commit("Candidate");
	const lawful = join(values.root, "local-work/comparison");
	expectComparison(
		values.compare(base, candidate, lawful),
		[base, candidate],
		["removed: site/held.txt"],
	);
	expectWorking([values, values.compareTree(base, { folder: lawful })], base);
	for (const [folder, compare, reason] of [
		[
			join(values.root, "included"),
			values.compare,
			new RegExp(SCRATCH_MUST_BE_GIT_IGNORED_PATTERN),
		],
		[
			join(values.temp, "comparison"),
			values.compare,
			new RegExp(SYSTEM_TEMP_SCRATCH_REFUSAL_PATTERN),
		],
		[
			join(values.candidate, "included"),
			(reference, _revision, location) =>
				values.compareTree(reference, { folder: location }),
			new RegExp(SCRATCH_MUST_BE_GIT_IGNORED_PATTERN),
		],
	]) {
		const refused = compare(base, candidate, folder);
		assert.equal(refused.status, 1);
		assert.match(refused.stderr, reason);
		assert.ok(refused.stderr.includes(folder));
		assert.equal(values.existsSync(folder), false);
	}
});

it("retains a tracked source that becomes ignored but excludes an untracked ignored neighbor", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	values.ignored.get(values.candidate).push("sources/");
	mutateCandidate(values, "sources/held.txt", "Tracked edit");
	mutateCandidate(values, "sources/local.txt", "Untracked");
	expectWorking([values, values.compareTree(base)], base, [
		"changed: site/held.txt",
	]);
	assert.ok(
		values.copies.some(([source]) => source.endsWith("sources/held.txt")),
	);
	assert.ok(
		values.copies.every(([source]) => !source.endsWith("sources/local.txt")),
	);
});

it("refuses an ignored scratch folder with a tracked member while accepting its ignored neighbor", () => {
	const { values, base, candidate } = stableComparison();
	const trackedFolder = join(values.root, "local-work/tracked");
	const ignoredFolder = join(values.root, "local-work/untracked");
	values.put(join(trackedFolder, "keep"), "Tracked notice");
	values.tracked.get(values.root).add("local-work/tracked/keep");
	const before = values.rootSnapshot();
	const refused = values.compare(base, candidate, trackedFolder);
	assert.equal(refused.status, 1);
	assert.ok(refused.stderr.includes(trackedFolder));
	assert.deepEqual(values.rootSnapshot(), before);
	expectComparison(values.compare(base, candidate, ignoredFolder), [
		base,
		candidate,
	]);
});

it("keeps committed-build subprocess temporary and npm cache write destinations inside scratch", () => {
	const { values, base, candidate } = stableComparison();
	expectComparison(values.compare(base, candidate), [base, candidate]);
	assert.equal(values.builds.length, 2);
	for (const { cwd, environment } of values.builds) {
		const building = join(cwd, "..");
		assert.ok(building.startsWith(`${values.scratch}/`));
		assert.equal(environment.TMPDIR, join(building, "temporary"));
		assert.equal(environment.TMP, environment.TMPDIR);
		assert.equal(environment.TEMP, environment.TMPDIR);
		assert.equal(environment.npm_config_cache, join(building, "npm-cache"));
		assert.equal(environment.npm_config_update_notifier, "false");
	}
});

it("stores both committed builds under their full commit hashes even with abbreviated inputs", () => {
	const { values, base, candidate } = stableComparison();
	const labels = [base.slice(0, 10), candidate.slice(0, 10)];
	expectComparison(values.compare(...labels), labels);
	assert.ok(values.readdirSync(values.scratch).includes(base));
	assert.ok(values.readdirSync(values.scratch).includes(candidate));
	assert.equal(values.cache(base).revision, base);
	assert.equal(values.cache(candidate).revision, candidate);
});

it("rebuilds an unchanged candidate working tree on every call without rebuilding the base", () => {
	const values = prepareGoldenValues();
	const base = values.workingBase();
	expectWorking([values, values.compareTree(base)], base);
	const cache = values.cache(base);
	const candidate = values.snapshot(values.candidate);
	expectWorking([values, values.compareTree(base)], base);
	assert.deepEqual(values.cache(base), cache);
	assert.deepEqual(values.snapshot(values.candidate), candidate);
	assert.equal(values.builds.length, 3);
	assert.notEqual(values.builds[1].cwd, values.builds[2].cwd);
	assert.deepEqual(values.readdirSync(values.scratch), [base]);
});
