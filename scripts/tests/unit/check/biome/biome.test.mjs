import assert from "node:assert/strict";
import { it } from "node:test";
import { runBiome } from "../../../../check/biome/biome.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

for (const [level, exit, expected] of [
	["esnext", 0, /0 findings$/],
	[
		"baseline-widely-available",
		1,
		/src\/probe.css: lint\/suspicious\/useBaseline/,
	],
	["unknown", 2, /unsupported browser level.*unknown/],
]) {
	it(`reads and validates the selected root's browser level (${level})`, () => {
		const context = buildCheckValues({
			"src/probe.css": "p { text-wrap: pretty; }\n",
			"tests/probe.mjs": "export {};\n",
		});
		const prepareRun = (args, root) => {
			assert.equal(root, context.root);
			assert.ok(args.includes(root + "/src/probe.css"));
			assert.equal(
				args.includes("--skip=suspicious/useBaseline"),
				level === "esnext",
			);
			const diagnostics =
				exit === 0
					? []
					: [
							{
								category: "lint/suspicious/useBaseline",
								severity: "error",
								location: { path: "src/probe.css" },
							},
						];
			const summary = {
				unchanged: args.filter((arg) => arg.startsWith(root + "/")).length,
				changed: 0,
				skipped: 0,
				diagnosticsNotPrinted: 0,
				warnings: 0,
				infos: 0,
				errors: diagnostics.length,
			};
			return {
				status: Number(diagnostics.length > 0),
				stdout: JSON.stringify({ summary, diagnostics }),
			};
		};
		const observe = () =>
			runBiome(context, {
				readLevel: (root) => {
					assert.equal(root, context.root);
					return level;
				},
				readBaselineRows: () => [],
				isFile: context.sources.exists,
				formatAndLint:
					level === "unknown"
						? () => assert.fail("Invalid browser level reached Biome")
						: prepareRun,
			});
		if (exit === 2) {
			assert.throws(observe, expected);
			return;
		}
		const { report } = observe();
		assert.equal(report.code, exit);
		assert.match(report.lines.join("\n"), expected);
	});
}
