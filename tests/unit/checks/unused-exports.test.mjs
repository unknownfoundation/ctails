// Named, aliased and namespace imports read exports differently; an unread named export beside a read one
// cannot be excused because the same module has another recognized export.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { readFileSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import config from "../../../knip.js";
import { makeTree, removeTrees } from "./tree.mjs";

after(removeTrees);
const tool = fileURLToPath(
	new URL("../../../node_modules/knip/bin/knip.js", import.meta.url),
);
const modulePath = "src/cloudforest/engine/games/game-ladder.mjs";

it("the unused gate refuses an extra export beside the generated entry callable", () => {
	const entry = "src/cloudforest/features/table/board-views.mjs";
	for (const planted of [true, false]) {
		const root = makeTree({
			"package.json": { name: "fixture", type: "module" },
			"knip.json": { ...config, entry: [entry, "scripts/lint-unused.mjs"] },
			"scripts/lint-unused.mjs": readFileSync(
				new URL("../../../scripts/lint-unused.mjs", import.meta.url),
				"utf8",
			),
			// The gate reads the site registry for the entry callables; this fixture has no site.
			"src/sites.mjs": "export const SITES = {};\n",
			"tool-baselines.json": {
				unused: { files: 0, exports: 0, nsExports: 0, heldExports: [] },
			},
			[entry]:
				"export function startBoardViews() {}\n" +
				(planted ? "export const unreadEntry = 1;" : ""),
		});
		symlinkSync(
			fileURLToPath(new URL("../../../node_modules", import.meta.url)),
			join(root, "node_modules"),
			"dir",
		);
		const result = spawnSync(
			process.execPath,
			[join(root, "scripts/lint-unused.mjs")],
			{ cwd: root, encoding: "utf8" },
		);
		assert.equal(result.status, Number(planted), result.stdout + result.stderr);
		assert.equal(result.stderr.includes("unreadEntry"), planted);
		assert.doesNotMatch(result.stderr, /startBoardViews/);
	}
});

it("Knip reports an unread export beside a read Ladder export", () => {
	for (const planted of [true, false]) {
		const root = makeTree({
			"package.json": { name: "fixture", type: "module" },
			"knip.json": {
				...config,
				entry: ["src/cloudforest/features/table/board-views.mjs"],
			},
			"src/cloudforest/features/table/board-views.mjs":
				'import { createLadderGame } from "../../engine/games/game-ladder.mjs"; createLadderGame();',
			[modulePath]:
				"export function createLadderGame() {}\n" +
				(planted ? "export const unreadLadder = 1;" : ""),
		});
		symlinkSync(
			fileURLToPath(new URL("../../../node_modules", import.meta.url)),
			join(root, "node_modules"),
			"dir",
		);
		const result = spawnSync(
			process.execPath,
			[tool, "--reporter", "json", "--no-progress"],
			{ cwd: root, encoding: "utf8" },
		);
		assert.equal(result.status, Number(planted), result.stdout + result.stderr);
		const { issues } = JSON.parse(result.stdout);
		assert.deepEqual(
			issues.flatMap((issue) =>
				issue.exports.map((finding) => [issue.file, finding.name]),
			),
			planted ? [[modulePath, "unreadLadder"]] : [],
		);
	}
});
