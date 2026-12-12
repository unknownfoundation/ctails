// The rendered reference uses the browser and preview flags and links the played-game trigger to its guide.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cpSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { repositoryDocs } from "../../../scripts/generate/repository.mjs";
import { makeTree, removeTrees } from "./tree.mjs";
import { copySourceFolder } from "../../lib/roots.mjs";

const SITE = fileURLToPath(new URL("../../../", import.meta.url));
const [commands, testing] = repositoryDocs(SITE).map(
	([, document]) => document,
);

describe("repository command references", () => {
	it("N026 lists an ungrouped discovered check exactly once under Other Checks", (t) => {
		const root = makeTree();
		t.after(removeTrees);
		for (const path of ["scripts", "docs/development", "tests"]) {
			cpSync(join(SITE, path), join(root, path), { recursive: true });
		}
		copySourceFolder(
			"scripts/inventory/style-audit",
			join(root, "scripts/inventory/style-audit"),
		);
		writeFileSync(
			join(root, "scripts/check/example.mjs"),
			"// Finds a missing example.\n//   node scripts/check/example.mjs\n",
		);
		const [, [, reference]] = repositoryDocs(root);
		assert.deepEqual(
			reference.split("\n").filter((line) => line.includes("`example`")),
			["| Other Checks | `example` | Finds a missing example. |"],
		);
	});

	it("shows the optional preview port", () => {
		const guide = readFileSync(
			new URL("../../../docs/development/commands.md", import.meta.url),
			"utf8",
		);
		assert.ok(
			commands.split("\n").includes("npm run serve -- [--port=<port>]"),
		);
		assert.ok(guide.split("\n").includes("npm run serve -- [--port=<port>]"));
	});

	it("lists the discovered path to run an integration check directly", (t) => {
		const root = makeTree();
		t.after(removeTrees);
		for (const path of ["scripts", "docs/development", "tests"]) {
			cpSync(join(SITE, path), join(root, path), { recursive: true });
		}
		copySourceFolder(
			"scripts/inventory/style-audit",
			join(root, "scripts/inventory/style-audit"),
		);
		const directory = "tests/integration/checks/";
		renameSync(
			join(root, directory, "product-records.test.mjs"),
			join(root, directory, "sample.test.mjs"),
		);
		const [[, reference]] = repositoryDocs(root);
		assert.match(
			reference,
			/^node scripts\/build\/node-version\.mjs && node --test tests\/integration\/checks\/sample\.test\.mjs$/m,
		);
		assert.doesNotMatch(
			reference,
			/--test tests\/integration\/checks\/product-records\.test\.mjs/,
		);
	});

	it("labels the tree list file as output", () => {
		const synopsis = commands
			.split("\n")
			.find(
				(line) =>
					line.startsWith("node tests/pages/same-tree.mjs") &&
					line.includes("--list="),
			);
		assert.match(synopsis ?? "", /--list=<output-file>/);
	});

	it("CB.08 lists each browser suite and its dry-run option", () => {
		assert.match(
			commands,
			/node scripts\/test\/browser\.mjs look\|table\|all \[--dry-run\]/,
		);
	});

	for (const runner of ["frames", "geometry"]) {
		it(`shows the browser width argument for ${runner}`, () => {
			const synopsis = commands
				.split("\n")
				.find((line) => line.startsWith(`node tests/${runner}/run.mjs `));
			assert.ok(synopsis?.includes("[--views=<widths>]"), synopsis);
		});
	}

	it("describes the Areas scope", () => {
		const areas = testing
			.split("\n")
			.find((line) => line.includes("| `areas` |"));
		assert.ok(
			areas?.includes(
				"Balloon’s catalogue area IDs and names agree with Soup.",
			),
			areas,
		);
	});

	it("describes the Laws scope and declared control sizes", () => {
		const laws = testing
			.split("\n")
			.find((line) => line.includes("| `laws` |"));
		assert.ok(
			laws?.includes(
				"Held builds are checked for prices, choice sources, local resources and declared CSS sizes for selected controls.",
			),
			laws,
		);
	});

	it("links the Forest measurement trigger to the played-game guide", () => {
		const guide = readFileSync(
			new URL("../../../docs/development/tests.md", import.meta.url),
			"utf8",
		);
		for (const text of [testing, guide]) {
			const recommendation = text
				.split("\n")
				.find((line) => line.includes("A Cloud Forest played-game input"));
			assert.ok(
				recommendation?.includes(
					"[Cloud Forest played games](../cloudforest/played-games.md)",
				),
				recommendation,
			);
		}
	});
});
