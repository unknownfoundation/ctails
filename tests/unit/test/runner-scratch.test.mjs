// Observe the working-directory request at the filesystem boundary without starting expensive child work.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	readdirSync,
	realpathSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, it } from "node:test";
import {
	fixtureGit,
	makeTree,
	removeTrees,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";

const site = new URL("../../../", import.meta.url);
after(removeTrees);

function scratchFixture() {
	const root = makeTree({
		".gitignore": ".tmp/\nignored/\nreports/\n",
		"package.json": { version: "1.0.0", scripts: { build: "node build.mjs" } },
		"src/cloudsunset/pages.json": { pages: {} },
		"src/cloudsunset/pages/config.mjs": {},
		"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		"dist/cloudsunset/index.html": "<title>Sunset</title>",
		"src/subject.mjs": "export const answer = 7;",
		"tests/unit/cloudsunset/probe.test.mjs":
			'import { it } from "node:test"; it("probe", () => {});',
		"tests/unit/shared/probe.build.mjs":
			'import { it } from "node:test"; it("build probe", () => {});',
		"tests/unit/shared/probe.test.mjs":
			'import { it } from "node:test"; it("shared probe", () => {});',
		"observe-scratch.mjs": `import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      fs.mkdtempSync = prefix => {
        console.error('scratch request: ' + prefix);
        throw new Error('scratch probe stops before allocation');
      };
      syncBuiltinESMExports();`,
	});
	writeFixtureSiteRegistry(root);
	cpSync(new URL("scripts/", site), join(root, "scripts"), { recursive: true });
	cpSync(new URL("tests/lib/", site), join(root, "tests/lib"), {
		recursive: true,
	});
	// The skipped-browser entry never opens addresses; it still calls its real child-log allocator.
	writeFileSync(
		join(root, "tests/lib/shards.mjs"),
		`export const checkAddressObservations = () => {};
    export const formatAddressObservation = () => {};
    export const planAddresses = () => {};
    export const readAddressCounts = () => {};`,
	);
	const future = new Date("2099-01-01");
	const page = join(root, "dist/cloudsunset/index.html");
	utimesSync(page, future, future);
	fixtureGit(root, "init", "-q");
	fixtureGit(root, "add", ".");
	fixtureGit(
		root,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.test",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"-qm",
		"Fixture",
	);
	const ignored = join(root, "ignored");
	const unignored = join(root, "source");
	const outside = join(makeTree(), "outside");
	mkdirSync(ignored);
	mkdirSync(unignored);
	mkdirSync(outside);
	const fallback = join(root, ".tmp/scratch");
	function request(args, temporary, prefix) {
		const env = {
			...process.env,
			TMPDIR: temporary,
			TMP: temporary,
			TEMP: temporary,
		};
		delete env.NODE_TEST_CONTEXT;
		delete env.SITE_TEST_BUILD_READY;
		if (temporary === undefined)
			for (const key of ["TMPDIR", "TMP", "TEMP"]) delete env[key];
		const result = spawnSync(
			process.execPath,
			["--import", join(root, "observe-scratch.mjs"), ...args],
			{ cwd: root, encoding: "utf8", env },
		);
		assert.ifError(result.error);
		const requests = [
			...result.stderr.matchAll(/^scratch request: (.+)$/gm),
		].map(([, path]) => path);
		assert.equal(requests.length, 1, result.stdout + result.stderr);
		assert.ok(requests[0].endsWith(prefix), result.stderr);
		return dirname(requests[0]);
	}
	return { root, ignored, unignored, outside, fallback, request };
}

function mutation(root) {
	return [
		join(root, "scripts/test/mutate.mjs"),
		join(root, "src/subject.mjs"),
		join(root, "tests/unit/cloudsunset/probe.test.mjs"),
		`--root=${root}`,
	];
}

const commands = [
	["mutation copy", "mutate-", mutation],
	[
		"acceptance child logs",
		"site-accept-",
		(root) => [
			join(root, "scripts/test/accept.mjs"),
			"cloudsunset",
			"--skip-browser",
		],
	],
	[
		"review build suite",
		"ctales-suite-",
		(root) => [join(root, "scripts/test/suites.mjs"), "build"],
	],
	[
		"accepted build save",
		"accepted-build-",
		(root) => [join(root, "scripts/test/build-golden.mjs"), "save"],
	],
	[
		"reference build",
		"build-reference-",
		(root) => [
			"--input-type=module",
			"-e",
			`import { openBuildReference } from './tests/lib/build-reference.mjs'; openBuildReference('HEAD', ${JSON.stringify(root)});`,
		],
	],
	[
		"browser profile",
		"tests-profile-",
		() => [
			"--input-type=module",
			"-e",
			`import { browser } from './tests/lib/browser.mjs'; await browser(9739, { env: {...process.env, CHROME: process.execPath} });`,
		],
	],
];

for (const [name, prefix, command] of commands) {
	it(`${name} uses ignored scratch rather than an outside temporary folder`, () => {
		const { root, ignored, outside, fallback, request } = scratchFixture();
		assert.equal(
			realpathSync(request(command(root), ignored, prefix)),
			realpathSync(ignored),
		);
		const before = readdirSync(outside);
		const requested = request(command(root), outside, prefix);
		assert.deepEqual(readdirSync(outside), before);
		assert.equal(realpathSync(requested), realpathSync(fallback));
	});

	it(`${name} uses linked ignored scratch but not linked unignored source`, () => {
		const { root, fallback, request } = scratchFixture();
		const linked = join(makeTree(), "repository");
		symlinkSync(root, linked, "dir");
		const ignored = join(linked, "ignored");
		const unignored = join(linked, "source");
		const selected = request(command(linked), ignored, prefix);
		const refused = request(command(linked), unignored, prefix);
		assert.deepEqual(
			[realpathSync(selected), realpathSync(refused)],
			[realpathSync(ignored), realpathSync(fallback)],
		);
	});
}

it("a temporary folder in unignored source cannot become mutation scratch", () => {
	const { root, unignored, fallback, request } = scratchFixture();
	assert.equal(
		realpathSync(request(mutation(root), unignored, "mutate-")),
		realpathSync(fallback),
	);
});

it("absence of a temporary folder setting does not select the system temporary folder", () => {
	const { root, fallback, request } = scratchFixture();
	assert.equal(
		realpathSync(request(mutation(root), undefined, "mutate-")),
		realpathSync(fallback),
	);
});
