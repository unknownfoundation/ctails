import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runKeys } from "../../../../check/keys/keys.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const CLEAN_KEY_SUMMARY_PATTERN =
	/1 registry keys read, 3 script files read, 1 areas read, 0 findings/;

const inspectKeys = (files) => {
	const report = runKeys(buildCheckValues(files));
	return { ...report, last: report.lines.at(-1) };
};

const inspectAggregate = (files) =>
	collectSingleCheck("keys", inspectKeys(files));

const MANAGER_FILE = "src/shared/features/memory.js";

const REGISTRY = {
	managers: [{ manager: "memory", file: MANAGER_FILE }],
	keys: [{ key: "volume", manager: "memory" }],
};

const buildTree = (changes = {}) => ({
	"src/shared/config/storage-keys.json": REGISTRY,
	[MANAGER_FILE]: "// memory\nlocalStorage.getItem('volume');\n",
	"src/cloudsoup/config/records/index.mjs": { areas: ["storage"] },
	"src/cloudsoup/reference-page.js": "// core\nconst a = 1;\n",
	...changes,
});

for (const [title, file, manager, finding] of [
	[
		"owner",
		"src/shared/features/absent.mjs",
		{ file: "src/shared/features/absent.mjs" },
		"the registered browser store owner is missing",
	],
	[
		"key module",
		"src/shared/features/keys.mjs",
		{ file: MANAGER_FILE, keyFile: "src/shared/features/keys.mjs" },
		"the registered browser key file is missing",
	],
]) {
	it(`names a missing browser store ${title}`, () => {
		const root = buildTree({
			"src/shared/config/storage-keys.json": {
				managers: [{ manager: "memory", ...manager }],
				keys: REGISTRY.keys,
			},
			[MANAGER_FILE]: "export {};",
		});
		const result = inspectKeys(root);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(`keys: ${file}: ${finding}`),
			result.lines.join("\n"),
		);
	});
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("keys check", () => {
	it("ends green where the store is a manager’s alone and its keys are the registry’s, naming what was read", () => {
		const result = inspectKeys(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"keys: 1 registry keys read, 2 script files read, 1 areas read, 0 findings",
		);
	});

	it("a manager reads keys declared in a separate module, and only the manager touches storage", () => {
		const keyFile = "src/shared/lib/memory-key.mjs";
		const registry = {
			managers: [{ manager: "memory", file: MANAGER_FILE, keyFile }],
			keys: [{ key: "cloudforest.current-table-key", manager: "memory" }],
		};
		const declaration = "export const key = 'cloudforest.current-table-key';\n";
		const files = {
			"src/shared/config/storage-keys.json": registry,
			[MANAGER_FILE]:
				"import { key } from '../lib/memory-key.mjs';\nlocalStorage.getItem(key);\n",
			[keyFile]: declaration,
		};
		const clean = inspectKeys(buildTree(files));

		assert.equal(clean.code, 0, clean.lines.join("\n"));
		assert.equal(
			clean.last,
			"keys: 1 registry keys read, 3 script files read, 1 areas read, 0 findings",
		);

		const planted = inspectKeys(
			buildTree({
				...files,
				[keyFile]: `${declaration}localStorage.getItem(key);\n`,
			}),
		);

		assert.equal(planted.code, 1);
		assert.ok(
			planted.lines.includes(
				`keys: ${keyFile}: touches the browser's store; only a manager's file does (src/shared/config/storage-keys.json)`,
			),
		);
	});

	it("ends red, naming a reason for each unit, on a tree that holds none of them", () => {
		const result = inspectKeys({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"keys: read no registry keys: src/shared/config/storage-keys.mjs holds none",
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
		const result = inspectKeys(
			buildTree({
				"src/cloudsoup/reference-page.js":
					"// core\nlocalStorage.setItem('volume', 1);\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				"keys: src/cloudsoup/reference-page.js: touches the browser's store; only a manager's file does (src/shared/config/storage-keys.json)",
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
		"src/shared/config/storage-keys.json": {
			managers: [
				{ manager: "Balloon history", file: balloonFile },
				{ manager: "Forest history", file: forestFile },
			],
			keys: [
				{ key: "cloudballoon.answered.<area>", manager: "Balloon history" },
				{ key: "cloudforest.answered.<area>", manager: "Forest history" },
			],
		},
		"src/cloudsoup/config/records/index.mjs": { areas: ["storage"] },
		[balloonFile]:
			balloonStore +
			"localStorage.setItem('cloudballoon.answered.storage', value);\n",
		[forestFile]:
			forestStore +
			"localStorage.setItem('cloudforest.answered.storage', value);\n",
	};

	it("accepts equal key suffixes under their own product namespaces", () => {
		const green = inspectAggregate(files);

		assert.equal(green.code, 0, green.lines.join("\n"));
		assert.ok(
			green.lines.includes(
				"keys: 2 registry keys read, 2 script files read, 1 areas read, 0 findings",
			),
		);
		assert.equal(green.last, "all: 1 checks run, 0 failed");
	});

	it("names a writer of another product’s area history with the same suffix", () => {
		const red = inspectAggregate({
			...files,
			[balloonFile]: files[balloonFile].replace(
				"cloudballoon.answered.storage",
				"cloudforest.answered.storage",
			),
		});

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
		const result = inspectKeys(
			buildTree({
				[MANAGER_FILE]:
					"// memory\nlocalStorage.getItem('volume');\nlocalStorage.getItem('brightness');\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				'keys: src/shared/features/memory.js: names the key "brightness", which src/shared/config/storage-keys.json does not hold',
			),
		);
	});

	it("checks a retired snapshot key in its owner alongside the current key", () => {
		const key = "cloudforest.table-checkpoint.ladder",
			old = "cloudforest.game.v16.ladder";
		const registry = {
			managers: [{ manager: "memory", file: MANAGER_FILE }],
			keys: [{ manager: "memory", key, retired: [old] }],
		};
		const fixtureFiles = {
			"src/shared/config/storage-keys.json": registry,
			[MANAGER_FILE]: `const keys=['${key}','${old}'];`,
		};
		const clean = inspectKeys(buildTree(fixtureFiles));

		assert.equal(clean.code, 0, clean.lines.join("\n"));

		const stray = inspectKeys(
			buildTree({
				...fixtureFiles,
				"src/cloudsoup/reference-page.js": `const old='${old}';`,
			}),
		);

		assert.equal(stray.code, 1);
		assert.ok(
			stray.lines.some(
				(line) => line.includes(old) && line.includes("whose owner is memory"),
			),
		);

		const missing = inspectKeys(
			buildTree({ ...fixtureFiles, [MANAGER_FILE]: `const key='${key}';` }),
		);

		assert.equal(missing.code, 1);
		assert.ok(
			missing.lines.some(
				(line) => line.includes("does not name") && line.includes(old),
			),
		);
	});

	it("refuses the retired Forest game key even in the saved-game key module", () => {
		const file = "src/cloudforest/adapters/checkpoint-store.mjs";
		const keyFile = "src/cloudforest/adapters/checkpoint-keys.mjs";
		const manager = "Forest saved-game";
		const duplicateFiles = {
			"src/shared/config/storage-keys.json": {
				managers: [{ manager, file, keyFile }],
				keys: [{ key: "cloudforest.current-table-key", manager }],
			},
			[MANAGER_FILE]:
				"// The only storage owner in this tree is Forest saved-game.\n",
			[file]: "localStorage.getItem(key);\n",
			[keyFile]: "export const key = 'cloudforest.current-table-key';\n",
		};
		const green = inspectKeys(buildTree(duplicateFiles));

		assert.equal(green.code, 0, green.lines.join("\n"));

		const plant = inspectKeys(
			buildTree({
				...duplicateFiles,
				[keyFile]:
					duplicateFiles[keyFile] +
					"export const oldKey = 'cloudforest.game';\n",
			}),
		);

		assert.equal(plant.code, 1);
		assert.ok(
			plant.lines.includes(
				"keys: " +
					keyFile +
					': names the key "cloudforest.game", which src/shared/config/storage-keys.json does not hold',
			),
		);
	});
});

it("reads the declared registry module and ignores an unrelated file under the former registry name", () => {
	const { "src/shared/config/storage-keys.json": _registry, ...root } =
		buildTree({
			"src/shared/config/storage-keys.mjs": REGISTRY,
			"src/family/keys.json": { managers: [], keys: [] },
		});
	const result = inspectKeys(root);
	assert.equal(result.code, 0);
	assert.match(result.last, CLEAN_KEY_SUMMARY_PATTERN);
});

it("names an invalid key, its missing owner and a quiz outside the reference areas", () => {
	const result = inspectKeys(
		buildTree({
			"src/shared/config/storage-keys.json": {
				managers: REGISTRY.managers,
				keys: [...REGISTRY.keys, { key: "Odd Name", manager: "absent" }],
			},
			"src/cloudballoon/config/records/catalogue.mjs": {
				areas: ["compute", "all"],
			},
		}),
	);
	assert.deepEqual(result.lines, [
		'keys: src/cloudballoon/config/records/catalogue.mjs: the quiz area "compute" is no area of Cloud Soup\'s',
		'keys: src/shared/config/storage-keys.json: the key "Odd Name" does not match a product, Forest or shared key',
		'keys: src/shared/config/storage-keys.json: the key "Odd Name" names the manager "absent", which the registry does not hold',
		"keys: 2 registry keys read, 2 script files read, 1 areas read, 3 findings",
	]);
});

it("names the missing relocated reference index", () => {
	const files = buildTree({
		"src/cloudsoup/config/records/index.schema.json": {},
		"src/cloudballoon/config/records/catalogue.mjs": { areas: ["storage"] },
	});
	assert.equal(inspectKeys(files).code, 0);
	const { "src/cloudsoup/config/records/index.mjs": _index, ...missing } =
		files;
	const result = inspectKeys(missing);
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			"keys: read no areas: src/cloudsoup/config/records/index.mjs holds none",
		),
	);
	assert.ok(
		result.lines.includes(
			'keys: src/cloudballoon/config/records/catalogue.mjs: the quiz area "storage" is no area of Cloud Soup\'s',
		),
	);
});

it("permits references to the sound key while ignoring storage calls in comments", () => {
	const result = inspectKeys(
		buildTree({
			"src/shared/config/storage-keys.json": {
				managers: REGISTRY.managers,
				keys: [{ key: "sound", manager: "memory" }],
			},
			[MANAGER_FILE]: "localStorage.getItem('sound');",
			"src/cloudsoup/reference-page.js":
				"const marker = 'sound'; // localStorage.getItem('volume');\n/* sessionStorage.clear(); */",
		}),
	);
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"keys: 1 registry keys read, 2 script files read, 1 areas read, 0 findings",
	]);
});

it("the key check refuses an additional reader or writer, including a module or markup generator", () => {
	const forest = "src/cloudforest/adapters/";
	const balloon = "src/cloudballoon/adapters/";
	const declarations = [
		["table", `${forest}checkpoint-store.mjs`, "cloudforest.current-table-key"],
		["settings", `${forest}settings.mjs`, "cloudforest.settings"],
		["history", `${balloon}answer-history.mjs`, "cloudballoon.answered.<area>"],
	];
	const files = {
		"src/shared/config/storage-keys.mjs": {
			managers: declarations.map(([manager, file]) => ({ manager, file })),
			keys: declarations.map(([manager, , key]) => ({ manager, key })),
		},
		"src/cloudsoup/config/records/index.mjs": { areas: ["storage"] },
		...Object.fromEntries(
			declarations.map(([, file, key]) => [
				file,
				key.endsWith("<area>")
					? "localStorage.getItem('cloudballoon.answered.' + area);"
					: `localStorage.getItem(${JSON.stringify(key)});`,
			]),
		),
	};
	const storeTouch =
		"touches the browser's store; only a manager's file does (src/shared/config/storage-keys.mjs)";
	for (const [file, source, finding] of [
		[
			"second-reader.mjs",
			"window.localStorage.getItem('cloudforest.settings');",
			storeTouch,
		],
		[
			"second-writer.js",
			"const current = 'cloudforest.current-table-key'; origin.localStorage.setItem(current,'bad');",
			storeTouch,
		],
		[
			"answer-reader.mjs",
			"store['getItem']('cloudballoon.answered.storage');",
			'names the browser key "cloudballoon.answered.storage", whose owner is history',
		],
	]) {
		const result = inspectKeys({
			...files,
			[`src/cloudforest/${file}`]: source,
		});
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.includes(`keys: src/cloudforest/${file}: ${finding}`),
			result.lines.join("\n"),
		);
	}
	assert.equal(inspectKeys(files).code, 0);
});

it("rejects a version embedded in an active storage key while permitting it among retired keys", () => {
	const active = "cloudforest.table-checkpoint.v18.ladder";
	const stable = "cloudforest.table-checkpoint.ladder";
	const registration = (key, retired = []) =>
		inspectKeys(
			buildTree({
				"src/shared/config/storage-keys.json": {
					managers: REGISTRY.managers,
					keys: [{ key, manager: "memory", retired }],
				},
				[MANAGER_FILE]: `const keys = ${JSON.stringify([key, ...retired])};`,
			}),
		);
	assert.equal(registration(active).code, 1);
	assert.equal(registration(stable, [active]).code, 0);
});
