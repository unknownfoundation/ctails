import assert from "node:assert/strict";
import { it } from "node:test";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CHECK_CATALOGUE } from "../../../../shared/config/check-catalogue.mjs";
import {
	collectCheckEntries,
	listCheckEntries,
} from "../../../../shared/repository/list-check-entries.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const entry = (group, name, source = "// Usage: [--root=<folder>]") => {
	const file = group ? group + "/" + name : name;
	return {
		file,
		group,
		name,
		address: "/example/" + file,
		source,
		regular: true,
	};
};

it("discovers standalone source checks", () => {
	const records = [
		...["file-length", "source-json", "test-place", "class-names"].map((name) =>
			entry(name, name + ".mjs"),
		),
		entry("legacy", "script-kinds.mjs", "// A non-entry module"),
		entry("legacy", "unimported-exports.mjs", "// A non-entry module"),
		entry("all", "all.mjs"),
		entry("duplicates", "duplicates.mjs"),
		{ ...entry("", "not-a-file.mjs"), regular: false },
	];
	const checks = collectCheckEntries(records, CHECK_CATALOGUE);
	assert.deepEqual(
		checks.map(({ name }) => name),
		["class-names", "file-length", "source-json", "test-place"],
	);
});

it("exercises a registered single check", () => {
	const check = entry(
		"review-addresses",
		"review-addresses.mjs",
		"// Usage: [<site>] [--root=<folder>]",
	);
	assert.deepEqual(collectCheckEntries([check], CHECK_CATALOGUE), [
		{
			name: "review-addresses",
			file: check.file,
			group: check.group,
			address: check.address,
			header: [" Usage: [<site>] [--root=<folder>]"],
			usages: ["[<site>] [--root=<folder>]"],
		},
	]);
});

it("refuses duplicate names from different groups", () => {
	assert.throws(
		() =>
			collectCheckEntries(
				[entry("group", "probe.mjs"), entry("", "probe.mjs")],
				CHECK_CATALOGUE,
			),
		{ message: "duplicate check command probe" },
	);
});

it("discovers physical commands at the check root and in a single group", (t) => {
	t.after(stopFixtureTrees);
	const source = "// Usage: [--root=<folder>]";
	const root = buildCheckFixtureTree({
		"checks/zeta.mjs": source,
		"checks/quality/alpha.mjs": source,
		"checks/quality/archive/hidden.mjs": source,
		"checks/quality/local.mjs": "// Imported by the check.",
		"checks/all/all.mjs": source,
		"checks/duplicates/duplicates.mjs": source,
		"checks/tool.py": source,
	});
	const folder = join(root, "checks");
	let checks;
	assert.doesNotThrow(() => {
		checks = listCheckEntries(pathToFileURL(folder), CHECK_CATALOGUE);
	});
	assert.ok(Array.isArray(checks));
	assert.deepEqual(
		checks.map(({ name, group, file, address }) => ({
			name,
			group,
			file,
			address,
		})),
		[
			{
				name: "alpha",
				group: "quality",
				file: "quality/alpha.mjs",
				address: join(folder, "quality/alpha.mjs"),
			},
			{
				name: "zeta",
				group: "",
				file: "zeta.mjs",
				address: join(folder, "zeta.mjs"),
			},
		],
	);
});
