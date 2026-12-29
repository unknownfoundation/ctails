import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { copyBuildInputs } from "../../../../shared/repository/copy-build-inputs.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";

it("keeps generated site reports out of scratch builds and preserves nested source", () => {
	const root = "/source-values";
	const scratch = "/scratch-values";
	const sources = {
		[join(root, "reports", "frames", "fixture.html")]: "<p>Captured report</p>",
		[join(root, "scripts", "reports", "example.mjs")]:
			"export const example = true;",
	};
	const written = new Map();
	copyBuildInputs(
		{
			root,
			scratch,
			sources: { hasDirectory: () => false },
			excludedFile: "scripts/shared/config/weight-budgets.mjs",
			layout: {
				sourceFolder: "src",
				familyFolder: "src/shared",
				dataFolder: "data",
				products: [],
			},
		},
		{
			copy: (source, destination, { filter }) => {
				for (const [file, contents] of Object.entries(sources))
					if (file.startsWith(`${source}/`) && filter(file))
						written.set(destination + file.slice(source.length), contents);
			},
		},
	);

	assert.equal(
		[...written.keys()].some((path) =>
			path.startsWith(join(scratch, "reports")),
		),
		false,
	);
	assert.equal(
		written.get(join(scratch, "scripts", "reports", "example.mjs")),
		"export const example = true;",
	);
});

it("copies authored family, product and data folders and skips the excluded file alone", (t) => {
	t.after(stopFixtureTrees);
	const excludedFile = "scripts/shared/config/weight-budgets.mjs";
	const sourceFiles = {
		"src/sites.mjs": "export {};",
		"src/shared/locales/shared.mjs": "export default { title: 'Family' };",
		"src/demo/features/nested/record.mjs": "export const record = true;",
		"src/other/page.mjs": "export {};",
		"data/demo/words.json": '{"word":"Value"}',
		"scripts/named.mjs": "export {};",
		[excludedFile]: "export default 0;",
	};
	const root = buildCheckFixtureTree(sourceFiles);
	const scratch = buildCheckFixtureTree();
	const inputs = {
		root,
		sources: buildSourceFileReader(root),
		files: ["scripts"],
		layout: {
			sourceFolder: "src",
			familyFolder: "src/shared",
			dataFolder: "data",
			products: ["demo"],
		},
	};
	copyBuildInputs({ ...inputs, scratch, excludedFile });

	for (const siteFile of [
		"src/sites.mjs",
		"src/shared/locales/shared.mjs",
		"src/demo/features/nested/record.mjs",
		"data/demo/words.json",
		"scripts/named.mjs",
	])
		assert.equal(
			readFileSync(join(scratch, siteFile), "utf8"),
			sourceFiles[siteFile],
		);
	assert.equal(existsSync(join(scratch, "src/other")), false);
	assert.equal(existsSync(join(scratch, excludedFile)), false);

	const whole = buildCheckFixtureTree();
	copyBuildInputs({ ...inputs, scratch: whole });
	assert.equal(existsSync(join(whole, excludedFile)), true);
});
