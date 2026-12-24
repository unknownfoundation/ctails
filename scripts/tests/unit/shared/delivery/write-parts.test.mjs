// Use controlled part sources and budgets to prove failure never publishes partial output.
import {
	buildScriptAddress,
	findScriptAddress as findDeliveredScript,
	readLogicalScriptAddress,
} from "../../../../shared/delivery/script-addresses.mjs";
import { PART_DELIVERY } from "../../../../shared/config/part-delivery.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { basename, dirname, join, resolve } from "node:path";
import vm from "node:vm";
import { createHash } from "node:crypto";
import {
	listParts,
	checkFirstLoadWeights,
	writeParts as publishParts,
	requireWeightBudgets,
	readPart,
	renderListScript,
} from "../../../../shared/delivery/write-parts.mjs";

const HEAVY_PAGE_NAME_PATTERN = /^a\/two\.html: /;

const OVERSIZED_FIRST_LOAD_PATTERN =
	/^a\/index\.html: its first load is 512001 bytes/;

const EXACT_PART_COMPUTE_LISTED_TWICE_PATTERN = /^part compute: listed twice$/;

const OVERSIZED_PART_FINDING_PATTERN =
	/^part big: 512001 bytes, over the budget of 512000 a part$/;

const HASHED_ARTWORK_PART_NAME_PATTERN = /^artwork\.[0-9a-f]{16}\.js$/;

const PART_SHA256_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

const LEADING_PART_COMPUTE_ITS_SCRIPT_THROWS_PATTERN =
	/^part compute: its script throws: /;

const FIVE_HUNDRED_KILOBYTES = 512000;

const TEST_BUDGETS = Object.freeze({
	default: FIVE_HUNDRED_KILOBYTES,
	sites: {},
});

const SHA256_OF_ARRAY_1_2_3 =
	"a615eeaee21de5179de080de8c3052c8da901138406ba71c38c032845f7d54f4";

const REGISTER_HEAD = "window.CTales.parts.register('big', '";

const REGISTER_TAIL = "');";

const PAGE_BYTES = 1000;

const THREE_CONTENT_VALUES = [1, 2, 3];

const STORAGE_CONTENT = { q: [3] };

const buildPartRegistration = (name, content) =>
	`window.CTales.parts.register('${name}', ${JSON.stringify(content)});\n`;

const buildPartSettings = (...entries) => ({
	out: "parts",
	files: entries.map(([name, source]) => ({ name, source })),
});

const readFrom = (sources) => (source) =>
	source in sources ? sources[source] : null;

const buildPartOfSize = (bytes) =>
	REGISTER_HEAD +
	"x".repeat(bytes - REGISTER_HEAD.length - REGISTER_TAIL.length) +
	REGISTER_TAIL;

const buildPageWeight = (page, bytes) => ({ page, bytes });

it("stops a part whose script never reaches registration", () => {
	const result = readPart(
		{ name: "runaway", text: "while (true) {}" },
		{ evaluateTimeout: 20 },
	);
	assert.deepEqual(result, {
		problem:
			"part runaway: its script throws: Script execution timed out after 20ms",
	});
});

it("does not consult the delivered cache for an absent authored part source", () => {
	const result = publishParts(
		{
			root: "/part-fixture",
			dist: "/part-fixture/dist",
			budgets: TEST_BUDGETS,
			delivery: PART_DELIVERY,
			parts: buildPartSettings(["sample", "src/sample.js"]),
			pages: [],
		},
		{
			readSources: () => ({ exists: () => false }),
			findDeliveredScript: () =>
				assert.fail("looked up a hash for a source outside the part output"),
			writeFile: () => assert.fail("wrote an invalid part set"),
			createFolder: () =>
				assert.fail("opened a destination for an invalid part set"),
		},
	);
	assert.deepEqual(result, {
		list: [],
		files: [],
		problems: ["part sample: no file src/sample.js"],
	});
});

for (const policy of [
	{ default: 0, sites: {} },
	{ default: 1.5, sites: {} },
	{ default: 100 },
	{ default: 100, sites: [] },
]) {
	it(
		"refuses an invalid default budget or sites object: " +
			JSON.stringify(policy),
		() => {
			assert.throws(() => requireWeightBudgets(policy, "weight policy"), {
				message:
					"weight policy needs a positive default byte limit and a sites object",
			});
		},
	);
}

for (const policy of [
	{ bytes: 0, reason: "override" },
	{ bytes: 20 },
	{ bytes: 20, reason: " " },
]) {
	it(
		"requires an override to hold positive bytes and a reason: " +
			JSON.stringify(policy),
		() => {
			assert.throws(
				() =>
					requireWeightBudgets(
						{ default: 100, sites: { sample: policy } },
						"weight policy",
					),
				{
					message:
						"weight policy: sample needs a positive byte limit and a reason",
				},
			);
		},
	);
}

it("applies the site's first-load limit including its reason without inheriting overrides", () => {
	const sites = Object.create({
		inherited: { bytes: 700, reason: "another site" },
	});
	sites.sample = { bytes: 700, reason: "local artwork" };
	const budgets = requireWeightBudgets(
		{ default: 500, sites },
		"weight policy",
	);
	const page = "sample/index.html";
	assert.deepEqual(
		checkFirstLoadWeights([{ page, bytes: 700 }], "sample", budgets),
		[],
	);
	assert.deepEqual(
		checkFirstLoadWeights([{ page, bytes: 701 }], "sample", budgets),
		[
			"sample/index.html: its first load is 701 bytes without the fonts, over the budget of 700 (local artwork)",
		],
	);
	assert.deepEqual(
		checkFirstLoadWeights([{ page, bytes: 600 }], "inherited", budgets),
		[
			"sample/index.html: its first load is 600 bytes without the fonts, over the budget of 500",
		],
	);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("the list of parts", () => {
	it("a part is listed with its name, its file, its bytes and the SHA-256 of its content's JSON", () => {
		const text = buildPartRegistration("compute", THREE_CONTENT_VALUES);
		const { list, problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});

		assert.deepEqual(problems, []);
		assert.deepEqual(list, [
			{
				name: "compute",
				file: buildScriptAddress("compute.js", text),
				bytes: Buffer.byteLength(text),
				checksum: SHA256_OF_ARRAY_1_2_3,
			},
		]);
	});

	it("the bytes of a part are counted in UTF-8, as the file holds them", () => {
		const text = buildPartRegistration("compute", "Ж");
		const { list } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});

		assert.equal(list[0].bytes, text.length + 1);
	});

	it("the parts are listed in the order of their names, whatever the order they are given in", () => {
		const sources = {
			"b.js": buildPartRegistration("storage", 1),
			"a.js": buildPartRegistration("compute", 2),
		};
		const { list } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["storage", "b.js"], ["compute", "a.js"]),
			read: readFrom(sources),
		});

		assert.deepEqual(
			list.map(({ name }) => name),
			["compute", "storage"],
		);
	});

	it("a part listed twice is a problem, and the part beside it is still listed", () => {
		const sources = {
			"a.js": buildPartRegistration("compute", 1),
			"b.js": buildPartRegistration("storage", 2),
		};
		const { list, problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(
				["compute", "a.js"],
				["storage", "b.js"],
				["compute", "a.js"],
			),
			read: readFrom(sources),
		});

		assert.deepEqual(problems, ["part compute: listed twice"]);
		assert.deepEqual(
			list.map(({ name }) => name),
			["compute", "storage"],
		);
	});

	it("one file listed under two names is a problem", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"], ["storage", "a.js"]),
			read: readFrom({ "a.js": buildPartRegistration("compute", 1) }),
		});

		assert.deepEqual(problems, [
			"part storage: the file a.js is listed under another name",
		]);
	});

	it("a part whose file is missing is a problem naming the file", () => {
		const { list, problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "gone.js"]),
			read: readFrom({}),
		});

		assert.deepEqual(problems, ["part compute: no file gone.js"]);
		assert.deepEqual(list, []);
	});

	it("a name that is not kebab-case is a problem", () => {
		for (const name of ["Compute", "a b", "a--b", "", undefined]) {
			const { problems } = listParts({
				delivery: PART_DELIVERY,
				budgets: TEST_BUDGETS,
				parts: buildPartSettings([name, "a.js"]),
				read: readFrom({ "a.js": buildPartRegistration("compute", 1) }),
			});
			assert.deepEqual(
				problems,
				[`parts: the name ${JSON.stringify(name)} is not kebab-case`],
				`name ${String(name)}`,
			);
		}
	});

	it("a part with no source is a problem", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: { out: "parts", files: [{ name: "compute" }] },
			read: readFrom({}),
		});

		assert.deepEqual(problems, ["part compute: it has no source"]);
	});

	it("a script that registers nothing is a problem", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": "// empty\n" }),
		});

		assert.deepEqual(problems, ["part compute: its script registers nothing"]);
	});

	it("a script that registers two contents is a problem", () => {
		const text =
			buildPartRegistration("compute", 1) + buildPartRegistration("compute", 2);
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});

		assert.deepEqual(problems, [
			"part compute: its script registers 2 contents, not one",
		]);
	});

	it("a script that registers another name is a problem naming it", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": buildPartRegistration("storage", 1) }),
		});

		assert.deepEqual(problems, [
			"part compute: its script registers the name storage",
		]);
	});

	it("a script that throws is a problem naming the error", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": "throw new Error('broken');" }),
		});

		assert.deepEqual(problems, ["part compute: its script throws: broken"]);
	});

	it("a script that reaches for the page is a problem, not a crash of the build", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({ "a.js": 'document.title = "x";' }),
		});

		assert.equal(problems.length, 1);
		assert.match(problems[0], LEADING_PART_COMPUTE_ITS_SCRIPT_THROWS_PATTERN);
	});

	it("a content with no JSON form is a problem", () => {
		const { problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({
				"a.js": "window.CTales.parts.register('compute', () => 1);",
			}),
		});

		assert.deepEqual(problems, ["part compute: its content has no JSON form"]);
	});

	it("a build.json whose parts hold no files, no out or an out that leaves dist is a problem", () => {
		const read = readFrom({});
		const invalidPartSettings = [
			{ out: "parts", files: [] },
			{ files: [] },
			{ out: "/parts", files: [{ name: "a", source: "a.js" }] },
			{ out: "parts/", files: [{ name: "a", source: "a.js" }] },
			{ out: "../parts", files: [{ name: "a", source: "a.js" }] },
		];

		for (const parts of invalidPartSettings)
			assert.ok(
				listParts({
					delivery: PART_DELIVERY,
					budgets: TEST_BUDGETS,
					parts,
					read,
				}).problems.length >= 1,
				JSON.stringify(parts),
			);
		assert.deepEqual(
			listParts({
				delivery: PART_DELIVERY,
				budgets: TEST_BUDGETS,
				parts: null,
				read,
			}).problems,
			["parts: build.json gives no object"],
		);
	});

	it("readPart gives the content of a script that registers its own name once", () => {
		assert.deepEqual(
			readPart(
				{
					name: "compute",
					text: buildPartRegistration("compute", { a: 1 }),
				},
				PART_DELIVERY,
			).content,
			{ a: 1 },
		);
	});
});

describe("the budget of a first load", () => {
	const quizPage = "cloudballoon/index.html";

	it("a page one byte below 500 KB and on it passes, and one byte above is over", () => {
		for (const [bytes, over] of [
			[FIVE_HUNDRED_KILOBYTES - 1, false],
			[FIVE_HUNDRED_KILOBYTES, false],
			[FIVE_HUNDRED_KILOBYTES + 1, true],
		]) {
			const problems = checkFirstLoadWeights(
				[buildPageWeight(quizPage, bytes)],
				undefined,
				TEST_BUDGETS,
			);
			assert.deepEqual(
				problems,
				over
					? [
							`${quizPage}: its first load is ${bytes} bytes without the fonts, over the budget of ${FIVE_HUNDRED_KILOBYTES}`,
						]
					: [],
				`${bytes} bytes`,
			);
		}
	});

	it("the page's own bytes are in its first load", () => {
		const problems = checkFirstLoadWeights(
			[buildPageWeight(quizPage, FIVE_HUNDRED_KILOBYTES + 1)],
			undefined,
			TEST_BUDGETS,
		);

		assert.equal(problems.length, 1);
	});

	it("each page is weighed by itself, and only the heavy one is named", () => {
		const problems = checkFirstLoadWeights(
			[
				buildPageWeight("a/index.html", PAGE_BYTES),
				buildPageWeight("a/two.html", FIVE_HUNDRED_KILOBYTES + 1),
			],
			undefined,
			TEST_BUDGETS,
		);

		assert.equal(problems.length, 1);
		assert.match(problems[0], HEAVY_PAGE_NAME_PATTERN);
	});

	it("no page at all weighs nothing, and is no problem", () => {
		assert.deepEqual(checkFirstLoadWeights([], undefined, TEST_BUDGETS), []);
	});
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("the parts written into dist", () => {
	const buildRoot = () => {
		const root = "/part-values";
		const files = new Map([
			[
				join(root, "src/compute.js"),
				buildPartRegistration("compute", { q: [1, 2] }),
			],
			[
				join(root, "src/storage.js"),
				buildPartRegistration("storage", STORAGE_CONTENT),
			],
		]);
		const folders = new Set();
		const writeFileSync = (path, bytes) => files.set(path, bytes);
		const readFileSync = (path, encoding) =>
			encoding ? files.get(path) : Buffer.from(files.get(path));
		const findScriptAddress = (path) =>
			findDeliveredScript(path, (folder) =>
				[...files.keys()]
					.filter((file) => dirname(file) === folder)
					.map((file) => basename(file)),
			);
		const writeParts = (options) =>
			publishParts(options, {
				readSources: () => ({
					exists: (path) => files.has(resolve(root, path)),
					read: (path) => files.get(resolve(root, path)),
				}),
				findDeliveredScript: findScriptAddress,
				createFolder: (folder) => folders.add(folder),
				writeFile: writeFileSync,
			});
		return {
			root,
			writeParts,
			writeFileSync,
			readFileSync,
			findScriptAddress,
			existsSync: (path) => folders.has(path),
		};
	};
	const parts = buildPartSettings(
		["storage", "src/storage.js"],
		["compute", "src/compute.js"],
	);
	const lightPages = [buildPageWeight("a/index.html", PAGE_BYTES)];

	it("the supplied budget controls whether the part is written", () => {
		const { root, writeParts, writeFileSync, readFileSync, findScriptAddress } =
			buildRoot();

		const dist = join(root, "dist");
		const source = "src/big.js";

		writeFileSync(join(root, source), buildPartOfSize(100));

		const rejected = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: 99, sites: {} },
			root,
			dist,
			parts: buildPartSettings(["big", source]),
			pages: [],
		});

		assert.deepEqual(rejected.problems, [
			"part big: 100 bytes, over the budget of 99 a part",
		]);
		assert.deepEqual(rejected.files, []);

		const accepted = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: 100, sites: {} },
			root,
			dist,
			parts: buildPartSettings(["big", source]),
			pages: [],
		});

		assert.deepEqual(accepted.problems, []);
		assert.equal(
			readFileSync(findScriptAddress(join(dist, "parts/big.js"))).length,
			100,
		);
	});

	it("writes a part at the default budget but does not publish a part one byte over", () => {
		for (const bytes of [511999, 512000, 512001]) {
			const {
				root,
				writeParts,
				writeFileSync,
				readFileSync,
				findScriptAddress,
				existsSync,
			} = buildRoot();
			const dist = join(root, "cloudsunset", "dist");
			const source = "src/big.js";
			writeFileSync(join(root, source), buildPartOfSize(bytes));
			const { problems, files } = writeParts({
				delivery: PART_DELIVERY,
				budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
				root,
				dist,
				parts: buildPartSettings(["big", source]),
				pages: lightPages,
			});
			if (bytes > 512000) {
				assert.deepEqual(problems, [
					"part big: 512001 bytes, over the budget of 512000 a part",
				]);
				assert.deepEqual(files, []);
				assert.equal(existsSync(join(dist, "parts")), false);
			} else {
				assert.deepEqual(problems, []);
				assert.equal(
					readFileSync(findScriptAddress(join(dist, "parts", "big.js"))).length,
					bytes,
				);
			}
		}
	});

	it("each part is copied byte for byte into the out folder, with parts.json and parts.js beside", () => {
		const { root, writeParts, readFileSync, findScriptAddress } = buildRoot();

		const { list, files, problems } = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts,
			pages: lightPages,
		});
		assert.deepEqual(problems, []);
		assert.deepEqual(files.map(readLogicalScriptAddress), [
			"parts/compute.js",
			"parts/storage.js",
			"parts/parts.json",
			"parts/parts.js",
		]);
		assert.equal(
			readFileSync(
				findScriptAddress(join(root, "dist", "parts", "compute.js")),
				"utf8",
			),
			readFileSync(join(root, "src", "compute.js"), "utf8"),
		);
		assert.deepEqual(
			JSON.parse(
				readFileSync(join(root, "dist", "parts", "parts.json"), "utf8"),
			),
			{ parts: list },
		);
		assert.equal(
			readFileSync(
				findScriptAddress(join(root, "dist", "parts", "parts.js")),
				"utf8",
			),
			renderListScript(list),
		);
	});

	it("the script index declares the list to the loader", () => {
		const { root, writeParts, readFileSync, findScriptAddress } = buildRoot();

		const { list } = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts,
			pages: lightPages,
		});
		const declaredPartLists = [];
		const writePartList = (items) => declaredPartLists.push(items);
		vm.runInNewContext(
			readFileSync(
				findScriptAddress(join(root, "dist", "parts", "parts.js")),
				"utf8",
			),
			{
				window: {
					CTales: {
						parts: { declare: writePartList },
					},
				},
			},
		);
		assert.equal(declaredPartLists.length, 1);
		assert.deepEqual(JSON.parse(JSON.stringify(declaredPartLists[0])), list);
	});

	it("two writes of the same parts give the same bytes", () => {
		const { root, writeParts, readFileSync, findScriptAddress } = buildRoot();

		writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts,
			pages: lightPages,
		});
		const initialPartLists = ["parts.json", "parts.js"].map((file) =>
			readFileSync(
				findScriptAddress(join(root, "dist", "parts", file)),
				"utf8",
			),
		);
		writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts,
			pages: lightPages,
		});
		assert.deepEqual(
			["parts.json", "parts.js"].map((file) =>
				readFileSync(
					findScriptAddress(join(root, "dist", "parts", file)),
					"utf8",
				),
			),
			initialPartLists,
		);
	});

	it("a part missing writes nothing and says so", () => {
		const { root, writeParts, existsSync } = buildRoot();

		const missing = buildPartSettings(
			["storage", "src/storage.js"],
			["gone", "src/gone.js"],
		);
		const { files, problems } = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts: missing,
			pages: lightPages,
		});
		assert.deepEqual(problems, ["part gone: no file src/gone.js"]);
		assert.deepEqual(files, []);
		assert.equal(existsSync(join(root, "dist", "parts")), false);
	});

	it("a page over the budget writes nothing and names the page", () => {
		const { root, writeParts, existsSync } = buildRoot();

		const heavyPages = [
			buildPageWeight("a/index.html", FIVE_HUNDRED_KILOBYTES + 1),
		];
		const { files, problems } = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts,
			pages: heavyPages,
		});
		assert.equal(problems.length, 1);
		assert.match(problems[0], OVERSIZED_FIRST_LOAD_PATTERN);
		assert.deepEqual(files, []);
		assert.equal(existsSync(join(root, "dist", "parts")), false);
	});

	it("a part twice and a part over budget are both said in one run", () => {
		const { root, writeParts, writeFileSync } = buildRoot();

		writeFileSync(
			join(root, "src", "big.js"),
			buildPartOfSize(FIVE_HUNDRED_KILOBYTES + 1),
		);
		const faulty = buildPartSettings(
			["compute", "src/compute.js"],
			["compute", "src/compute.js"],
			["big", "src/big.js"],
		);
		const { problems } = writeParts({
			delivery: PART_DELIVERY,
			budgets: { default: FIVE_HUNDRED_KILOBYTES, sites: {} },
			root,
			dist: join(root, "dist"),
			parts: faulty,
			pages: lightPages,
		});
		assert.equal(problems.length, 2);
		assert.match(problems[0], EXACT_PART_COMPUTE_LISTED_TWICE_PATTERN);
		assert.match(problems[1], OVERSIZED_PART_FINDING_PATTERN);
	});

	it("the checksum a list holds is the SHA-256 of the JSON text of the content, as another tool computes it", () => {
		const { list } = listParts({
			delivery: PART_DELIVERY,
			budgets: TEST_BUDGETS,
			parts: buildPartSettings(["compute", "a.js"]),
			read: readFrom({
				"a.js": buildPartRegistration("compute", { q: [1, 2] }),
			}),
		});

		assert.equal(
			list[0].checksum,
			createHash("sha256").update('{"q":[1,2]}').digest("hex"),
		);
	});
});

const delivery = { namePattern: /^[a-z][a-z-]+$/, evaluateTimeout: 50 };

const readSettings = { default: 100, sites: {} };

it("indexes prepared part bytes by exact registration, name and delivered hash", () => {
	const artwork = 'window.CTales.parts.register("artwork", "<svg></svg>");';
	const budgets = requireWeightBudgets(readSettings, "budgets");
	const parts = {
		out: "site/parts",
		files: [
			{ name: "artwork", source: "artwork.js" },
			{ name: "missing", source: "missing.js" },
		],
	};
	const result = listParts({
		parts,
		delivery,
		budgets,
		read: (name) => (name === "artwork.js" ? artwork : null),
	});

	assert.deepEqual(result.problems, ["part missing: no file missing.js"]);
	assert.deepEqual([...result.texts], [["artwork", artwork]]);
	assert.equal(result.list[0].bytes, Buffer.byteLength(artwork));
	assert.equal(result.list[0].name, "artwork");
	assert.match(result.list[0].file, HASHED_ARTWORK_PART_NAME_PATTERN);
	assert.match(result.list[0].checksum, PART_SHA256_DIGEST_PATTERN);
	assert.deepEqual(readPart({ name: "expected", text: artwork }, delivery), {
		problem: "part expected: its script registers the name artwork",
	});
});
