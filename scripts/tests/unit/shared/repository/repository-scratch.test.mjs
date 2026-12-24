import assert from "node:assert/strict";
import { join, relative } from "node:path";
import { it } from "node:test";
import { REPOSITORY_SCRATCH } from "../../../../shared/config/repository-scratch.mjs";
import {
	checkScratchPath,
	chooseScratchParent,
	hasFolderOverlap,
	isUnignoredSourceFolder,
	resolvePhysicalPath,
} from "../../../../shared/repository/repository-scratch.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

it("recognizes overlap in both directions and through an existing symlink ancestor", () => {
	const root = "/checked-repository";
	const source = join(root, "src");
	const sibling = join(root, "src-other");
	const alias = join(root, "alias");
	const present = new Set([root, source, sibling, alias]);
	const readPaths = {
		exists: (path) => present.has(path),
		realPath: (path) => (path === alias ? source : path),
	};
	const overlaps = (first, second) =>
		hasFolderOverlap(first, second, (path) =>
			resolvePhysicalPath(path, readPaths),
		);

	assert.equal(
		resolvePhysicalPath(join(alias, "new"), readPaths),
		join(source, "new"),
	);
	assert.equal(overlaps(source, source), true);
	assert.equal(overlaps(source, join(source, "new")), true);
	assert.equal(overlaps(join(source, "new"), source), true);
	assert.equal(overlaps(source, join(alias, "new")), true);
	assert.equal(overlaps(source, sibling), false);
});

const preparedRoot = "/checked-repository";

const allowed = join(preparedRoot, "ignored/alternate");

const denied = join(preparedRoot, "src/current");

const acceptedLink = join(preparedRoot, "accepted-scratch");

const refusedLink = join(preparedRoot, "source-link");

const aliases = new Map([
	[acceptedLink, allowed],
	[refusedLink, denied],
]);

const directories = new Set([
	"/",
	preparedRoot,
	allowed,
	denied,
	acceptedLink,
	refusedLink,
]);

const resolvePath = (path) =>
	resolvePhysicalPath(path, {
		exists: (candidate) => directories.has(candidate),
		realPath: (candidate) => aliases.get(candidate) ?? candidate,
	});

const choose = (requested) =>
	chooseScratchParent(preparedRoot, REPOSITORY_SCRATCH, {
		requested,
		isIgnored: (sourceRoot, folder, settings) =>
			checkScratchPath(relative(sourceRoot, resolvePath(folder)), settings, {
				hasIndex: () => true,
				checkIgnore: (path) => ({
					status: Number(path !== "ignored/alternate/"),
				}),
				listIndexed: () => ({ status: 0, stdout: "" }),
			}),
	});

const fallback = join(preparedRoot, REPOSITORY_SCRATCH.defaultDirectory);

it("a temporary folder in unignored source cannot become mutation scratch", () => {
	assert.equal(choose(denied), fallback);
});

it("absence of a temporary folder setting does not select the system temporary folder", () => {
	const selected = chooseScratchParent(preparedRoot, REPOSITORY_SCRATCH, {
		requested: undefined,
		isIgnored: () =>
			assert.fail("the repository has no requested folder to inspect"),
	});
	assert.equal(selected, fallback);
});

for (const name of ["mutation copy", "accepted build save"]) {
	it(`${name} uses ignored scratch rather than an outside temporary folder`, () => {
		assert.equal(choose(allowed), allowed);
		assert.equal(choose("/outside-scratch"), fallback);
	});

	it(`${name} uses linked ignored scratch but not linked unignored source`, () => {
		assert.equal(resolvePath(choose(acceptedLink)), allowed);
		assert.equal(choose(refusedLink), fallback);
	});
}

it("uses an ignored scratch directory only when none of its contents are indexed", () => {
	const checkIgnore = (file) => ({ status: Number(file !== "scratch/") });
	const check = (folder, tracked) =>
		checkScratchPath(folder, REPOSITORY_SCRATCH, {
			hasIndex: () => true,
			checkIgnore,
			listIndexed: (file) => {
				assert.equal(file, "scratch");
				return { status: 0, stdout: tracked };
			},
		});

	assert.equal(check("scratch", ""), true);
	assert.equal(check("other", ""), false);
	assert.equal(check("scratch", "scratch/indexed.txt\0"), false);
});

it("restricts archive scratch to its conventional folder without consulting Git", () => {
	const guards = {
		hasIndex: () => false,
		checkIgnore: () => assert.fail("archive has no ignore check"),
		listIndexed: () => assert.fail("archive has no index"),
	};
	const check = (path) => checkScratchPath(path, REPOSITORY_SCRATCH, guards);
	assert.equal(check(REPOSITORY_SCRATCH.folder), true);
	assert.equal(check(REPOSITORY_SCRATCH.defaultDirectory), true);
	for (const path of [
		"",
		"..",
		"../foreign",
		"/foreign",
		"ordinary",
		`${REPOSITORY_SCRATCH.folder}-other`,
	])
		assert.equal(check(path), false, path);
});

it("does not ask Git about a source directory in an archive", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/nimbus/page.mjs": "export {};",
	});
	assert.equal(
		isUnignoredSourceFolder(root, "src/nimbus", {
			...REPOSITORY_SCRATCH,
			runGit: assert.fail,
		}),
		false,
	);
});

it("reads Git's exact ignore verdict or reports its execution failure", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		[REPOSITORY_SCRATCH.gitMarker]: "held marker\n",
		"src/nimbus/page.mjs": "export {};",
	});
	const path = "src/nimbus";
	const check = (result) =>
		isUnignoredSourceFolder(root, path, {
			...REPOSITORY_SCRATCH,
			runGit: (program, args, settings) => {
				assert.equal(program, "git");
				assert.deepEqual(args, [
					"-C",
					root,
					"check-ignore",
					"-q",
					"--",
					`${path}/`,
				]);
				assert.deepEqual(settings, { encoding: "utf8" });
				return result;
			},
		});
	assert.equal(check({ status: 0 }), false);
	assert.equal(check({ status: 1 }), true);
	assert.throws(
		() => check({ status: null, error: Error("git unavailable") }),
		{ message: "git unavailable" },
	);
	assert.throws(() => check({ status: 128, stderr: "bad index\n" }), {
		message: "bad index",
	});
});
