// The changed-page list is confined to its report folder.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const OUTPUT_MUST_BE_IN_REPORTS_ADDRESSES_PATTERN =
	/output must be in reports\/addresses/;

const changedPages = fileURLToPath(
	new URL(
		"../../../../report/changed-pages/changed-pages.mjs",
		import.meta.url,
	),
);

const site = fileURLToPath(new URL("../../../../../", import.meta.url));

describe("changed pages", () => {
	after(stopFixtureTrees);
	it("confines the address list command to the addresses report kind", (t) => {
		const before = buildCheckFixtureTree({
			"src/fixture/pages.json": "{}",
			"dist/fixture/index.html": "<p>Before</p>",
		});
		const candidate = buildCheckFixtureTree({
			"src/fixture/pages.json": "{}",
			"dist/fixture/index.html": "<p>After</p>",
		});
		const name = `address-probe-${basename(candidate)}.txt`;
		for (const command of [changedPages]) {
			const expected = join(site, "reports/addresses", name);
			t.after(() => rmSync(expected, { force: true }));
			const run = (output) =>
				spawnSync(
					process.execPath,
					[
						command,
						"fixture",
						`--against=${before}`,
						`--root=${candidate}`,
						`--list=${output}`,
					],
					{ cwd: site, encoding: "utf8" },
				);
			const accepted = run(`reports/addresses/${name}`);
			assert.equal(accepted.status, 0, accepted.stderr);
			assert.equal(readFileSync(expected, "utf8"), "fixture/index.html\n");
			rmSync(expected);
			for (const output of [
				`reports/${name}`,
				`${["test", "results"].join("-")}/${name}`,
				join(candidate, name),
			]) {
				const file = resolve(site, output);
				t.after(() => rmSync(file, { force: true }));
				const refused = run(output);
				assert.equal(
					refused.status,
					2,
					`${command}\n${refused.stdout}${refused.stderr}`,
				);
				assert.match(
					refused.stderr,
					OUTPUT_MUST_BE_IN_REPORTS_ADDRESSES_PATTERN,
				);
				assert.ok(!existsSync(file), file);
			}
		}
	});
});
