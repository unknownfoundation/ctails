import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, it } from "node:test";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	MODULE_PATH,
	TEST_HEAD,
	TEST_PATH,
} from "../../../unit/run/mutation-tests/fixtures/mutation-values.mjs";

const EARLY_RETURN_TIMEOUT_PATTERN =
	/src\/subject\.mjs:1: timed out: return early/;

const NOTHING_PROVED = 2;

const SHORT_TIMEOUT_MS = 1500;

const count = (
	mutations,
	killed,
	{ survived, otherResults: { invalid = 0, timedOut = 0, errors = 0 } = {} },
) =>
	`mutate: ${mutations} mutations, ${killed} killed, ${survived} survived, ${invalid} invalid, ${timedOut} timed out, ${errors} test errors`;

after(stopFixtureTrees);

it("resolves a relative root and reports a real child that exceeds the mutation timeout", () => {
	const module = "export function ready() {\n  return true;\n}\n";
	const proof =
		TEST_HEAD +
		"it('waits for readiness', async () => {\n" +
		"  if (!subject.ready()) await new Promise(resolve => setTimeout(resolve, 20000));\n" +
		"  assert.equal(subject.ready(), true);\n});\n";
	const root = buildCheckFixtureTree({
		[MODULE_PATH]: module,
		[TEST_PATH]: proof,
	});
	const command = fileURLToPath(
		new URL(
			"../../../../run/mutation-tests/mutation-tests.mjs",
			import.meta.url,
		),
	);
	const observed = spawnSync(
		process.execPath,
		[
			command,
			join(root, MODULE_PATH),
			join(root, TEST_PATH),
			`--root=${relative(process.cwd(), root)}`,
			`--timeout=${SHORT_TIMEOUT_MS}`,
		],
		{ encoding: "utf8", timeout: 10000 },
	);

	assert.equal(
		observed.status,
		NOTHING_PROVED,
		observed.error ?? observed.stderr,
	);
	assert.match(observed.stdout, EARLY_RETURN_TIMEOUT_PATTERN);
	assert.equal(
		observed.stdout.trim().split("\n").at(-1),
		count(1, 0, { survived: 0, otherResults: { timedOut: 1 } }),
	);
	assert.equal(readFileSync(join(root, MODULE_PATH), "utf8"), module);
	assert.equal(readFileSync(join(root, TEST_PATH), "utf8"), proof);
});
