import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { GOLDEN_SETTINGS } from "../../../../run/build-golden/settings.mjs";
import {
	checkFiles,
	checkGoldenManifest,
	readBuiltFiles,
} from "../../../../run/build-golden/read-golden-receipts.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { prepareGoldenValues } from "./fixtures/golden-values.mjs";

const SHA256_DIGEST_PATTERN = /^[a-f\d]{64}$/;

const LINK_SYMBOLIC_PATTERN = /link.*symbolic link/;

const INVALID_BUILD_GOLDEN_ENTRY_PATTERN = /invalid build golden entry/;

const MISSING_DISTRIBUTION_FILES_PATTERN = /missing distribution files/;

const EXPECTED_REVISION_AND_FILES_PATTERN = /expected a revision and files/;

const delivered = [
	".index",
	"cloudballoon/.index",
	"cloudforest/.index",
	"cloudsoup/.index",
	"cloudsunset/.index",
];

const build = (fixture, destination = fixture.root) => {
	for (const file of delivered)
		fixture.put(join(destination, "dist", file), "held");
};

const readHeldBuild = (fixture, revision = "accepted") => ({
	revision,
	files: readBuiltFiles(fixture.root, true, {
		roots: GOLDEN_SETTINGS.distributionRoots,
		files: fixture,
	}),
});

const compare = (
	fixture,
	[root, roots = GOLDEN_SETTINGS.distributionRoots],
	golden,
) =>
	checkFiles(
		golden.files,
		readBuiltFiles(root, false, { roots, files: fixture }),
	);

it("refuses malformed and unordered receipt members or an incomplete inventory", () => {
	const ready = prepareGoldenValues();
	build(ready);
	const { revision, files } = readHeldBuild(ready);
	const roots = GOLDEN_SETTINGS.distributionRoots;
	const [first, second] = files;
	for (const change of [
		{ path: "/outside.html" },
		{ path: "folder\\index.html" },
		{ path: "folder/" },
		{ distribution: "unregistered" },
		{ sha256: "invalid" },
	]) {
		assert.throws(
			() =>
				checkGoldenManifest(
					{ revision, files: [{ ...first, ...change }] },
					roots,
				),
			INVALID_BUILD_GOLDEN_ENTRY_PATTERN,
		);
	}
	for (const entries of [
		[first, first],
		[second, first],
	]) {
		assert.throws(
			() => checkGoldenManifest({ revision, files: entries }, roots),
			INVALID_BUILD_GOLDEN_ENTRY_PATTERN,
		);
	}
	assert.throws(
		() =>
			checkGoldenManifest({ revision, files }, { ...roots, other: "extra" }),
		MISSING_DISTRIBUTION_FILES_PATTERN,
	);
	assert.throws(
		() => checkGoldenManifest({ revision, files: [] }, roots),
		EXPECTED_REVISION_AND_FILES_PATTERN,
	);
});

it("compares a relocated distribution by identity and finds exactly one changed file", () => {
	const ready = prepareGoldenValues();
	build(ready);
	const golden = readHeldBuild(ready);
	const moved = { site: "relocated/dist" };
	ready.mkdirSync(join(ready.root, "relocated"));
	ready.renameSync(join(ready.root, "dist"), join(ready.root, moved.site));
	assert.ok(
		golden.files.some(
			({ distribution, path }) =>
				distribution === "site" && path === "cloudsunset/.index",
		),
	);
	assert.deepEqual(compare(ready, [ready.root, moved], golden), []);
	ready.put(join(ready.root, moved.site, "cloudsunset/.index"), "Held");
	assert.deepEqual(compare(ready, [ready.root, moved], golden), [
		{ path: "site/cloudsunset/.index", change: "changed" },
	]);
});

it("compares a second build, then names added, changed and removed paths", () => {
	const ready = prepareGoldenValues();
	build(ready);
	build(ready, ready.candidate);
	const golden = readHeldBuild(ready);
	assert.equal(golden.files.length, 5);
	const members = golden.files.map(
		({ distribution, path }) => `${distribution}/${path}`,
	);
	assert.deepEqual(members, [...members].sort(calculateTextOrder));
	assert.ok(
		golden.files.every(
			({ type, sha256 }) =>
				type === "file" && SHA256_DIGEST_PATTERN.test(sha256),
		),
	);
	assert.deepEqual(compare(ready, [ready.candidate], golden), []);

	ready.put(join(ready.candidate, "dist/.index"), "Held");
	assert.deepEqual(compare(ready, [ready.candidate], golden), [
		{ path: "site/.index", change: "changed" },
	]);
	ready.put(join(ready.candidate, "dist/added"), "added");
	ready.rmSync(join(ready.candidate, "dist/cloudsunset/.index"));
	assert.deepEqual(compare(ready, [ready.candidate], golden), [
		{ path: "site/.index", change: "changed" },
		{ path: "site/added", change: "added" },
		{ path: "site/cloudsunset/.index", change: "removed" },
	]);
});

it("refuses symlinks in a distribution", () => {
	const ready = prepareGoldenValues();
	build(ready);
	ready.symlinkSync("../outside", join(ready.root, "dist/link"));
	assert.throws(() => readHeldBuild(ready), LINK_SYMBOLIC_PATTERN);
});

it("names every removed file even when the candidate omits an entire product directory", () => {
	const ready = prepareGoldenValues();
	build(ready);
	build(ready, ready.candidate);
	ready.put(join(ready.root, "dist/cloudsunset/assets/chart.svg"), "<svg/>");
	const golden = readHeldBuild(ready);
	ready.rmSync(join(ready.candidate, "dist/cloudsunset"), { recursive: true });

	assert.deepEqual(compare(ready, [ready.candidate], golden), [
		{ path: "site/cloudsunset/.index", change: "removed" },
		{ path: "site/cloudsunset/assets/chart.svg", change: "removed" },
	]);
});

it("distinguishes binary bytes with the same UTF-8 decoding", () => {
	const ready = prepareGoldenValues();
	const held = Buffer.from([0x80, 0x00]);
	const changed = Buffer.from([0x81, 0x00]);
	assert.equal(held.toString("utf8"), changed.toString("utf8"));
	ready.put(join(ready.root, "dist/picture.bin"), held);
	ready.put(join(ready.candidate, "dist/picture.bin"), held);
	const golden = readHeldBuild(ready);
	assert.deepEqual(compare(ready, [ready.candidate], golden), []);
	ready.put(join(ready.candidate, "dist/picture.bin"), changed);
	assert.deepEqual(compare(ready, [ready.candidate], golden), [
		{ path: "site/picture.bin", change: "changed" },
	]);
});

it("refuses a receipt outside its distribution and reports an absent candidate distribution", () => {
	const ready = prepareGoldenValues();
	build(ready);
	const golden = readHeldBuild(ready);
	const { roots, files } = {
		roots: GOLDEN_SETTINGS.distributionRoots,
		files: ready,
	};
	assert.throws(
		() =>
			checkGoldenManifest(
				{
					revision: golden.revision,
					files: [{ ...golden.files[0], path: "../outside" }],
				},
				roots,
			),
		INVALID_BUILD_GOLDEN_ENTRY_PATTERN,
	);
	assert.deepEqual(
		checkFiles(
			golden.files,
			readBuiltFiles(ready.candidate, false, { roots, files }),
		),
		delivered.map((path) => ({ path: `site/${path}`, change: "removed" })),
	);
});
