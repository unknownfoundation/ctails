import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { reportFixture } from "../../../../scripts/shared/testing/fixtures/report-fixture.mjs";
import { writeReview } from "../../../../scripts/report/review-page/review-page.mjs";
import { folder } from "../../../../scripts/shared/testing/fixtures/review-fixture.mjs";
import { plant } from "./fixtures/plant-review-runner.mjs";

const VIEW_WIDTH = 3;

const REVIEW_PAIRS_GROUPS_OMITTED_PATTERN =
	/^review: 2 pairs, \d+ groups, 0 omitted\b/;

export const registerPlantedReviewCases = (cases, runnerFile) => {
	for (const { runner, flags, steps, counts } of cases) {
		it(
			runner +
				" indexes every planted difference and preserves its failing count",
			(t) => {
				const dir = folder(t),
					out = reportFixture(t, "frames");
				plant(dir, runnerFile);
				const isFrames = runner === "frames";
				const callable = isFrames ? "compareFrames" : "compareMotion";
				const operands = isFrames
					? [
							"9250",
							join(dir, "design"),
							join(dir, "dist"),
							join(dir, "src", "site", "page-registry.json"),
							"--site=site",
						]
					: ["site", `--root=${dir}`, `--design=${join(dir, "design")}`];
				const result = spawnSync(
					process.execPath,
					[
						"--input-type=module",
						"-e",
						`import { ${callable} } from ${JSON.stringify(join(dir, runnerFile))}; process.exitCode = await ${callable}(process.argv.slice(1));`,
						"--",
						...operands,
						"--views=3",
						`--out=${out}`,
						...flags,
					],
					{ encoding: "utf8" },
				);
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.ok(result.stdout.includes(counts), result.stdout);
				const { pairs } = JSON.parse(readFileSync(join(out, "index.json")));
				assert.deepEqual(
					pairs.map((p) => p.step),
					steps,
				);
				assert.ok(
					pairs.every(
						(p) =>
							p.runner === runner &&
							p.site === "site" &&
							p.width === VIEW_WIDTH,
					),
				);
				assert.deepEqual(
					pairs.map((p) => p.pixels),
					[1, 1],
				);
				assert.match(writeReview(out), REVIEW_PAIRS_GROUPS_OMITTED_PATTERN);
				t.diagnostic(
					result.stdout.trim().split("\n").at(-1) +
						" (planted exit " +
						result.status +
						")",
				);
			},
		);
	}
};
