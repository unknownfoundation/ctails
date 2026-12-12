// Exercise the outer gate with known child transcripts so its verdict is independent of the child.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import {
	makeTree,
	removeTrees,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";

const site = new URL("../../../", import.meta.url);
const skippedSpecimen =
	"ok 1 - DT.01 the specimen inventory names existing inputs and matches the source directives # SKIP the task package is not in this checkout";

function summary({ tests = 2, pass = 2, fail = 0, skipped = 0 } = {}) {
	return `1..2
# tests ${tests}
# suites 0
# pass ${pass}
# fail ${fail}
# cancelled 0
# skipped ${skipped}
# todo 0
# duration_ms 1
`;
}

function outerGate(
	unitOutput,
	unitExit = 0,
	args = ["test"],
	{ changes, browserPlan, chromeMissing = false } = {},
) {
	const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
	const root = makeTree({
		"package.json": {
			scripts: {
				test: "node scripts/test/levels.mjs",
				build: "node build.mjs",
			},
		},
		"build.mjs": `import { writeFileSync } from 'node:fs';
      writeFileSync('built-mode', process.env.SITE_REVIEW_ADDRESSES === '1' ? 'review' : 'published');
      console.log('site: 4 products, 1 shared files, 5 files total');`,
		"scripts/test/suites.mjs": `const unit = process.argv[2] === 'unit';
      console.log(unit ? ${JSON.stringify(unitOutput.trimEnd())} : ${JSON.stringify(summary().trimEnd())});
      process.exitCode = unit ? ${unitExit} : 0;`,
		"scripts/test/levels.mjs": readFileSync(
			new URL("scripts/test/levels.mjs", site),
			"utf8",
		),
		"scripts/test/git.mjs": `console.log(${JSON.stringify(summary().trimEnd())});`,
		"tests/loader/run.mjs":
			"console.log('loader: 6 cases (3 from each of 2 origins), 6 passed, 0 failed');",
		"scripts/test/build-golden.mjs": "console.log('build: no golden saved');",
		"scripts/test/accept.mjs": `
      const { readFileSync } = await import('node:fs');
      console.log('acceptance build: ' + readFileSync('built-mode', 'utf8'));
      const args = process.argv.slice(2);
      const products = args[0] === 'all' ? ${JSON.stringify(products)} : args;
      console.log('address products: ' + products.join(' '));
      for (const product of products) console.log(product + ': addresses 1 0 findings: ACCEPTED');
      if (products.length > 1) console.log('accept: ' + products.length + ' products, ' + products.length + ' accepted, 0 refused');
    `,
		"scripts/test/report-run.mjs": readFileSync(
			new URL("scripts/test/report-run.mjs", site),
			"utf8",
		),
		"scripts/check/all.mjs": `export function checkFiles() { return ['names.mjs']; }
      if (process.argv[1]?.endsWith('/all.mjs')) {
        const name = process.argv[2];
        if (name === '--check=review-addresses') {
          const { readFileSync } = await import('node:fs');
          const mode = readFileSync('built-mode', 'utf8');
          console.log('address publication build: ' + mode);
          console.log('all: 1 checks run, ' + Number(mode !== 'published') + ' failed');
          process.exitCode = Number(mode !== 'published');
        } else if (name === '--check=names') console.log('all: 1 checks run, 0 failed');
        else { console.log('unknown check: ' + name); process.exitCode = 1; }
      }`,
		"scripts/build/review-addresses.mjs": readFileSync(
			new URL("scripts/build/review-addresses.mjs", site),
			"utf8",
		),
		"scripts/build/places.mjs": readFileSync(
			new URL("scripts/build/places.mjs", site),
			"utf8",
		),
		"scripts/build/node-version.mjs": readFileSync(
			new URL("scripts/build/node-version.mjs", site),
			"utf8",
		),
		"scripts/run-gates.mjs": readFileSync(
			new URL("scripts/run-gates.mjs", site),
			"utf8",
		),
		"tests/lib/browser.mjs": `export function browserExecutable() { ${chromeMissing ? 'throw new Error("Chrome unavailable");' : ""} }`,
		...Object.fromEntries(
			products.map((product) => ["src/" + product + "/pages/config.mjs", {}]),
		),
	});
	writeFixtureSiteRegistry(root);
	const selector = new URL("scripts/test/tests-for-change.mjs", site);
	if (changes === undefined) {
		writeFileSync(
			join(root, "scripts/test/tests-for-change.mjs"),
			`console.log(${JSON.stringify(
				JSON.stringify({
					files: [],
					browser:
						browserPlan ??
						products.map((site) => ({ runner: "addresses", site })),
				}),
			)});`,
		);
	} else {
		symlinkSync(selector, join(root, "scripts/test/tests-for-change.mjs"));
		for (const path of changes) {
			const file = join(root, path);
			mkdirSync(dirname(file), { recursive: true });
			if (!existsSync(file)) writeFileSync(file, "");
		}
		for (const args of [
			["init", "-q"],
			["add", "."],
			[
				"-c",
				"user.name=Fixture",
				"-c",
				"user.email=fixture@example.com",
				"commit",
				"-qm",
				"Initial",
			],
		]) {
			const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
			assert.equal(result.status, 0, result.stderr);
		}
		for (const path of changes) appendFileSync(join(root, path), "\n");
	}
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	const [label, ...selections] = args;
	const result =
		label !== "test" && changes === undefined
			? spawnSync(process.execPath, ["scripts/run-gates.mjs", ...args], {
					cwd: root,
					encoding: "utf8",
					env,
				})
			: spawnSync("npm", ["run", "--silent", label, "--", ...selections], {
					cwd: root,
					encoding: "utf8",
					env,
				});
	return { ...result, root };
}

describe("outer site gates", () => {
	after(removeTrees);

	it("RR.01 checks the publication build before opening a review build for acceptance", () => {
		const result = outerGate(summary());
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.deepEqual(
			result.stdout.match(/^(?:address publication|acceptance) build: .*$/gm),
			["address publication build: published", "acceptance build: review"],
		);
	});

	it("SC.03 ordinary npm test runs browser acceptance only for the changed products", () => {
		for (const [changes, expected] of [
			[["src/cloudsunset/pages/config.mjs"], "cloudsunset"],
			[
				[
					"src/cloudballoon/pages/config.mjs",
					"src/cloudsunset/pages/config.mjs",
				],
				"cloudballoon cloudsunset",
			],
		]) {
			const result = outerGate(summary(), 0, ["test"], { changes });
			assert.equal(result.status, 0, result.stderr + result.stdout);
			assert.deepEqual(
				[...result.stdout.matchAll(/^address products: (.+)$/gm)].map(
					([, products]) => products,
				),
				[expected],
			);
		}
	});

	it("SC.03 a shared change or a shared browser runner change selects all four products", () => {
		for (const path of [
			"src/shared/page.css",
			"tests/lib/browser.mjs",
			"scripts/test/accept.mjs",
		]) {
			const result = outerGate(summary(), 0, ["test"], { changes: [path] });
			assert.equal(result.status, 0, result.stderr + result.stdout);
			assert.match(
				result.stdout,
				/^address products: cloudsoup cloudballoon cloudforest cloudsunset$/m,
			);
		}
	});

	it("SC.03 a Look-only selector plan reaches all four product gates", () => {
		const result = outerGate(summary(), 0, ["test"], {
			browserPlan: [{ runner: "look" }],
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/^address products: cloudsoup cloudballoon cloudforest cloudsunset$/m,
		);
	});

	it("a loader-only selection runs the loader browser obligation without selecting product addresses", () => {
		const result = outerGate(summary(), 0, ["test"], {
			browserPlan: [{ runner: "loader" }],
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/^loader: 6 cases \(3 from each of 2 origins\), 6 passed, 0 failed$/m,
		);
		assert.doesNotMatch(result.stdout, /^address products:/m);
	});

	it("C10 refuses a selector record that names no registered product", () => {
		const result = outerGate(summary(), 0, ["test"], {
			browserPlan: [{ runner: "addresses", site: "invented" }],
		});
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, /invalid browser selection.*invented/);
		assert.doesNotMatch(result.stdout, /^address products:/m);
	});

	it("SC.03 the full test level selects all four products even for a one-product change", () => {
		const result = outerGate(summary(), 0, ["test", "full"], {
			changes: ["src/cloudsunset/pages/config.mjs"],
		});
		assert.equal(result.status, 0, result.stderr + result.stdout);
		assert.match(
			result.stdout,
			/^address products: cloudsoup cloudballoon cloudforest cloudsunset$/m,
		);
	});

	it("SC.03 the site test refuses an unknown product selection and extra arguments after full", () => {
		for (const args of [
			["test", "cloudsunset"],
			["test", "full", "extra"],
		]) {
			const result = outerGate(summary(), 0, args);
			assert.equal(result.status, 2, result.stderr + result.stdout);
			assert.equal(result.stdout, "");
			assert.match(
				result.stderr,
				/^usage: npm test -- unit\|change\|smoke\|full$/m,
			);
		}
	});

	it("SC.03 a documentation-only change completes without requiring Chrome", () => {
		const result = outerGate(summary(), 0, ["test"], {
			changes: ["README.md"],
			chromeMissing: true,
		});
		assert.equal(result.status, 0, result.stderr + result.stdout);
		assert.match(
			result.stdout,
			/^browser: no products selected by the change$/m,
		);
		assert.doesNotMatch(result.stdout, /^address products:/m);
		assert.match(
			result.stdout,
			/^test \| 6 groups passed, 0 failed, 0 blocked, 0 due \|/m,
		);
	});

	it("SC.03 fails the browser group when the selector rejects a missing test", () => {
		const changes = ["data/cloudsunset/register.json"];
		const result = outerGate(summary(), 0, ["test"], { changes });
		assert.equal(result.status, 1, result.stderr + result.stdout);
		assert.match(
			result.stdout,
			/^browser: product selection failed: tests-for-change: tests\/integration\/checks\/product-records\.test\.mjs: missing test file$/m,
		);
		assert.doesNotMatch(result.stdout, /^address products:/m);
		assert.match(
			result.stdout,
			/^test \| 6 groups passed, 1 failed, 0 blocked, 0 due \| failed: browser \|/m,
		);
	});

	it("N24.02 the outer gate accepts TAP and identifies the spec reporter as a refusal", () => {
		const tap = outerGate(summary());
		assert.equal(tap.status, 0, tap.stdout);
		assert.match(tap.stdout, /^test \| 7 groups passed, 0 failed/m);

		const spec = outerGate("ℹ tests 2\nℹ suites 0\nℹ pass 2\nℹ fail 0\n");
		assert.equal(spec.status, 1, spec.stdout);
		assert.match(
			spec.stdout,
			/^unit: expected TAP test summary, received spec output$/m,
		);
	});

	for (const [selection, basename, terminal, status] of [
		["names", "check-names.log", "none", 0],
		["absent-check", "check-selection.log", "failed: checks", 1],
	]) {
		it(`RP.03 publishes the focused check transcript when the check ${status ? "refuses" : "passes"}`, () => {
			const result = outerGate(summary(), 0, ["check", selection]);
			const path = "reports/checks/" + basename;
			assert.equal(result.status, status, result.stderr + result.stdout);
			assert.ok(
				result.stdout.trimEnd().endsWith(`${terminal} | log ${path}`),
				result.stdout,
			);
			const transcript = join(result.root, path);
			assert.ok(existsSync(transcript), "missing transcript " + path);
			assert.equal(readFileSync(transcript, "utf8"), result.stdout);
		});
	}

	for (const exit of [0, 1]) {
		it(`RP.03 publishes the test transcript when a required suite ${exit ? "fails" : "passes"}`, () => {
			const result = outerGate(summary(), exit);
			const path = "reports/tests/test.log";
			const terminal = exit ? "failed: unit" : "none";
			assert.equal(result.status, exit, result.stderr + result.stdout);
			assert.ok(
				result.stdout.trimEnd().endsWith(`${terminal} | log ${path}`),
				result.stdout,
			);
			const transcript = join(result.root, path);
			assert.ok(existsSync(transcript), "missing transcript " + path);
			assert.equal(readFileSync(transcript, "utf8"), result.stdout);
		});
	}

	it("N009 refuses a skipped required test and names it", () => {
		const result = outerGate(
			"ok 1 - required reading # SKIP " +
				"the task package is not in this checkout\n" +
				summary({ pass: 1, skipped: 1 }),
		);
		assert.equal(result.status, 1, result.stdout);
		assert.match(
			result.stdout,
			/^unit: required test skipped: required reading$/m,
		);
		assert.match(
			result.stdout,
			/^test \| 6 groups passed, 1 failed, 0 blocked, 0 due \| failed: unit \|/m,
		);
	});

	it("N009 refuses the specimen inventory case when it is skipped, as any required test", () => {
		const result = outerGate(
			skippedSpecimen + "\n" + summary({ pass: 1, skipped: 1 }),
		);
		assert.equal(result.status, 1, result.stdout);
		assert.match(
			result.stdout,
			/^unit: required test skipped: DT\.01 the specimen inventory/m,
		);
	});

	it("N010 refuses a failing terminal count and also honors a failing child exit", () => {
		for (const exit of [0, 1]) {
			const result = outerGate(summary() + summary({ pass: 1, fail: 1 }), exit);
			assert.equal(result.status, 1, result.stdout);
			assert.match(result.stdout, /^unit: exit [01], \d+ ms$/m);
			assert.match(result.stdout, /^unit: terminal summary reports 1 failed/m);
		}
		const result = outerGate(summary(), 1);
		assert.equal(result.status, 1, result.stdout);
		assert.match(result.stdout, /^unit: exit 1,/m);
	});

	it("R11 refuses repeated summaries and a single incomplete summary", () => {
		const incomplete = summary({ tests: 3 });
		for (const [output, diagnostic] of [
			[summary() + incomplete, /unit: expected one test summary, found 2/],
			[incomplete, /unit: incomplete test summary: 2 passed of 3 tests/],
		]) {
			const result = outerGate(output);
			assert.equal(result.status, 1, result.stdout);
			assert.match(result.stdout, diagnostic);
		}
		const complete = outerGate(summary());
		assert.equal(complete.status, 0, complete.stdout);
		assert.match(
			complete.stdout,
			/^test \| 7 groups passed, 0 failed, 0 blocked, 0 due \|/m,
		);
	});
});
