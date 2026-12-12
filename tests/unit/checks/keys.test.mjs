// Unit tests of the keys check (scripts/check/keys.mjs), on made trees. Claims, from its header:
//   1. A registry whose managers hold the store alone, and whose keys are named as the registry names them, ends green on
//      `N registry keys read, N script files read, N areas read, 0 findings`.
//   2. A tree with no registry, no script file and no area ends red with the reason for each unit.
//   3. A script that touches the browser's store outside a manager's file is a finding.
//   4. A key a manager's file names that the registry does not hold is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const MANAGER_FILE = "src/shared/features/memory.js";
const REGISTRY = {
	managers: [{ manager: "memory", file: MANAGER_FILE }],
	keys: [{ key: "volume", manager: "memory" }],
};
const tree = (changes = {}) =>
	makeTree({
		"src/shared/storage-keys.json": REGISTRY,
		[MANAGER_FILE]: "// memory\nlocalStorage.getItem('volume');\n",
		"data/cloudsoup/index.json": { areas: ["storage"] },
		"src/cloudsoup/reference-page.js": "// core\nconst a = 1;\n",
		...changes,
	});

describe("keys check", () => {
	after(removeTrees);

	it("ends green where the store is a manager’s alone and its keys are the registry’s, naming what was read", () => {
		const result = runCheck("keys", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"keys: 1 registry keys read, 2 script files read, 1 areas read, 0 findings",
		);
	});

	it("LY.05 a manager reads keys declared in a separate module, and only the manager touches storage", () => {
		const keyFile = "src/shared/lib/memory-key.mjs";
		const registry = {
			managers: [{ manager: "memory", file: MANAGER_FILE, keyFile }],
			keys: [{ key: "cloudforest.current-table-key", manager: "memory" }],
		};
		const declaration = "export const key = 'cloudforest.current-table-key';\n";
		const files = {
			"src/shared/storage-keys.json": registry,
			[MANAGER_FILE]:
				"import { key } from '../lib/memory-key.mjs';\nlocalStorage.getItem(key);\n",
			[keyFile]: declaration,
		};
		const clean = runCheck("keys", tree(files));
		assert.equal(clean.code, 0, clean.lines.join("\n"));
		assert.equal(
			clean.last,
			"keys: 1 registry keys read, 3 script files read, 1 areas read, 0 findings",
		);

		const planted = runCheck(
			"keys",
			tree({
				...files,
				[keyFile]: declaration + "localStorage.getItem(key);\n",
			}),
		);
		assert.equal(planted.code, 1);
		assert.ok(
			planted.lines.includes(
				`keys: ${keyFile}: touches the browser's store; only a manager's file does (src/shared/storage-keys.json)`,
			),
		);
	});

	it("ends red, naming a reason for each unit, on a tree that holds none of them", () => {
		const result = runCheck("keys", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"keys: read no registry keys: src/shared/storage-keys.json holds none",
			),
		);
		assert.ok(
			result.lines.includes(
				"keys: read no script files: no script file under an app or the shared folder",
			),
		);
		assert.ok(
			result.lines.includes(
				"keys: read no areas: data/cloudsoup/index.json holds none",
			),
		);
	});

	it("finds a script outside a manager that touches the store", () => {
		const result = runCheck(
			"keys",
			tree({
				"src/cloudsoup/reference-page.js":
					"// core\nlocalStorage.setItem('volume', 1);\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				"keys: src/cloudsoup/reference-page.js: touches the browser's store; only a manager's file does (src/shared/storage-keys.json)",
			),
		);
	});

	const balloonFile = "src/cloudballoon/adapters/answer-history.mjs";
	const forestFile = "src/cloudforest/adapters/answer-history.mjs";
	const balloonStore =
		"localStorage.setItem('cloudballoon.answered.' + area, value);\n";
	const forestStore =
		"localStorage.setItem('cloudforest.answered.' + area, value);\n";
	const files = {
		"src/shared/storage-keys.json": {
			managers: [
				{ manager: "Balloon history", file: balloonFile },
				{ manager: "Forest history", file: forestFile },
			],
			keys: [
				{ key: "cloudballoon.answered.<area>", manager: "Balloon history" },
				{ key: "cloudforest.answered.<area>", manager: "Forest history" },
			],
		},
		"data/cloudsoup/index.json": { areas: ["storage"] },
		[balloonFile]:
			balloonStore +
			"localStorage.setItem('cloudballoon.answered.storage', value);\n",
		[forestFile]:
			forestStore +
			"localStorage.setItem('cloudforest.answered.storage', value);\n",
	};

	it("N145 accepts equal key suffixes under their own product namespaces", () => {
		const green = runCheck("all", makeTree(files), ["--check=keys"]);
		assert.equal(green.code, 0, green.lines.join("\n"));
		assert.ok(
			green.lines.includes(
				"keys: 2 registry keys read, 2 script files read, 1 areas read, 0 findings",
			),
		);
		assert.equal(green.last, "all: 1 checks run, 0 failed");
	});

	it("N145 names a writer of another product’s area history with the same suffix", () => {
		const red = runCheck(
			"all",
			makeTree({
				...files,
				[balloonFile]: files[balloonFile].replace(
					"cloudballoon.answered.storage",
					"cloudforest.answered.storage",
				),
			}),
			["--check=keys"],
		);
		assert.equal(red.code, 1, red.lines.join("\n"));
		assert.ok(
			red.lines.includes(
				`keys: ${balloonFile}: names the browser key "cloudforest.answered.storage", whose owner is Forest history`,
			),
		);
		assert.ok(
			red.lines.includes(
				"keys: 2 registry keys read, 2 script files read, 1 areas read, 1 finding",
			),
		);
		assert.equal(red.last, "all: 1 checks run, 1 failed");
	});

	it("finds a key a manager names that the registry does not hold", () => {
		const result = runCheck(
			"keys",
			tree({
				[MANAGER_FILE]:
					"// memory\nlocalStorage.getItem('volume');\nlocalStorage.getItem('brightness');\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				'keys: src/shared/features/memory.js: names the key "brightness", which src/shared/storage-keys.json does not hold',
			),
		);
	});

	it("checks a retired snapshot key in its owner alongside the current key", () => {
		const key = "cloudforest.game.v17.ladder",
			old = "cloudforest.game.v16.ladder";
		const registry = {
			managers: [{ manager: "memory", file: MANAGER_FILE }],
			keys: [{ manager: "memory", key, retired: [old] }],
		};
		const files = {
			"src/shared/storage-keys.json": registry,
			[MANAGER_FILE]: `const keys=['${key}','${old}'];`,
		};
		const clean = runCheck("keys", tree(files));
		assert.equal(clean.code, 0, clean.lines.join("\n"));
		const stray = runCheck(
			"keys",
			tree({
				...files,
				"src/cloudsoup/reference-page.js": `const old='${old}';`,
			}),
		);
		assert.equal(stray.code, 1);
		assert.ok(
			stray.lines.some(
				(line) => line.includes(old) && line.includes("whose owner is memory"),
			),
		);
		const missing = runCheck(
			"keys",
			tree({ ...files, [MANAGER_FILE]: `const key='${key}';` }),
		);
		assert.equal(missing.code, 1);
		assert.ok(
			missing.lines.some(
				(line) => line.includes("does not name") && line.includes(old),
			),
		);
	});

	it("FR.10 refuses the retired Forest game key even in the saved-game key module", () => {
		const file = "src/cloudforest/adapters/checkpoint-store.mjs";
		const keyFile = "src/cloudforest/adapters/checkpoint-keys.mjs";
		const manager = "Forest saved-game";
		const files = {
			"src/shared/storage-keys.json": {
				managers: [{ manager, file, keyFile }],
				keys: [{ key: "cloudforest.current-table-key", manager }],
			},
			[MANAGER_FILE]:
				"// The only storage owner in this tree is Forest saved-game.\n",
			[file]: "localStorage.getItem(key);\n",
			[keyFile]: "export const key = 'cloudforest.current-table-key';\n",
		};
		const green = runCheck("keys", tree(files));
		assert.equal(green.code, 0, green.lines.join("\n"));
		const plant = runCheck(
			"keys",
			tree({
				...files,
				[keyFile]:
					files[keyFile] + "export const oldKey = 'cloudforest.game';\n",
			}),
		);
		assert.equal(plant.code, 1);
		assert.ok(
			plant.lines.includes(
				"keys: " +
					keyFile +
					': names the key "cloudforest.game", which src/shared/storage-keys.json does not hold',
			),
		);
	});
});
