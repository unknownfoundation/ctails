import assert from "node:assert/strict";
import { it } from "node:test";
import { runStyleAudit } from "../../../../report/style-audit/style-audit.mjs";

const SUPPORTED_PRODUCTS_PATTERN = /supported products/;

const scale = {
	items: [{ tokens: [{ name: "--space-1", $value: "0.5rem" }] }],
};
const spacing = "p { padding: 0.5rem; }";
const prepareAudit = (product, output) => ({
	sites: { [product]: { config: { styles: { out: output } }, styles: {} } },
	readScale: (path) => {
		assert.equal(path, "src/shared/tokens/scale.tokens.mjs");
		return scale;
	},
	readStylesheet: (path) => {
		assert.equal(path, `dist/${output}`);
		return spacing;
	},
});
const audit = (args, inputs) => {
	const lines = [];
	const problems = [];
	const status = runStyleAudit(args, {
		...inputs,
		writeLine: (line) => lines.push(line),
		writeProblem: (line) => problems.push(line),
	});
	return { status, lines, problems };
};

it("audits a supported spacing step from the relocated shared scale", () => {
	const inputs = prepareAudit("cloudsoup", "cloudsoup/cloudsoup.css");
	assert.deepEqual(audit(["--only=cloudsoup", "--totals"], inputs), {
		status: 0,
		lines: ["audit: 1 sites, uses/off-scale: Cloud Soup 1/0"],
		problems: [],
	});
});

it("audits the declared stylesheet output of a newly registered product", () => {
	const output = "specimen/registered.css";
	const inputs = prepareAudit("specimen", output);
	const args = ["--only=specimen", "--totals"];
	assert.deepEqual(audit(args, inputs), {
		status: 0,
		lines: ["audit: 1 sites, uses/off-scale: specimen 1/0"],
		problems: [],
	});
	assert.deepEqual(
		audit(args, { ...inputs, readStylesheet: () => undefined }),
		{
			status: 2,
			lines: [],
			problems: [`audit: no dist/${output}: build the site first`],
		},
	);
});

for (const scope of ["cloudsop", "specimen", ""]) {
	it(`the style inventory rejects unsupported scope "${scope}"`, () => {
		const result = audit([`--only=${scope}`, "--totals"], {
			...prepareAudit("cloudsoup", "cloudsoup/cloudsoup.css"),
			readScale: () =>
				assert.fail("unsupported scope must stop before reading the scale"),
		});
		assert.equal(result.status, 2);
		assert.match(result.problems.join("\n"), SUPPORTED_PRODUCTS_PATTERN);
		assert.deepEqual(result.lines, []);
	});
}
