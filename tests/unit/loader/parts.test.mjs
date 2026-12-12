// The list of a site's parts and its budget (scripts/build/parts.mjs). Claims, from the mechanism's rule:
//   2. the checksum is the SHA-256 of the JSON of the content the part's script registers.
//   3. a part listed twice, a file missing, a script that registers nothing, twice or another name, or a part over 512,000 bytes
//      is a problem, and nothing is written.
//   4. a page whose first load, without its fonts, is over 500 KB is a problem; the fonts and the parts are not in it.
//   5. the parts and their list are written under the folder the build.json names, the same bytes every time.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	mkdtempSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
	existsSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { createHash } from "node:crypto";
import {
	listParts,
	weighFirstLoads,
	writeParts,
	readPart,
	renderListScript,
} from "../../../scripts/build/parts.mjs";
import { firstLoad } from "../../../scripts/lib/first-load.mjs";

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
const CONTENT_OF_THREE = [1, 2, 3];
const STORAGE_CONTENT = { q: [3] };

const registerText = (name, content) =>
	`window.CTales.parts.register('${name}', ${JSON.stringify(content)});\n`;
const partsOf = (...entries) => ({
	out: "parts",
	files: entries.map(([name, source]) => ({ name, source })),
});
const readFrom = (sources) => (source) =>
	source in sources ? sources[source] : null;
// a part's script of exactly `bytes` bytes
const partOfSize = (bytes) =>
	REGISTER_HEAD +
	"x".repeat(bytes - REGISTER_HEAD.length - REGISTER_TAIL.length) +
	REGISTER_TAIL;
const pageOf = (page, bytes) => ({ page, bytes });

describe("the list of parts", () => {
	it("a part is listed with its name, its file, its bytes and the SHA-256 of its content's JSON", () => {
		const text = registerText("compute", CONTENT_OF_THREE);
		const { list, problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});
		assert.deepEqual(problems, []);
		assert.deepEqual(list, [
			{
				name: "compute",
				file: "compute.js",
				bytes: Buffer.byteLength(text),
				checksum: SHA256_OF_ARRAY_1_2_3,
			},
		]);
	});

	it("the bytes of a part are counted in UTF-8, as the file holds them", () => {
		const text = registerText("compute", "Ж");
		const { list } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});
		assert.equal(list[0].bytes, text.length + 1);
	});

	it("the parts are listed in the order of their names, whatever the order they are given in", () => {
		const sources = {
			"b.js": registerText("storage", 1),
			"a.js": registerText("compute", 2),
		};
		const { list } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["storage", "b.js"], ["compute", "a.js"]),
			read: readFrom(sources),
		});
		assert.deepEqual(
			list.map(({ name }) => name),
			["compute", "storage"],
		);
	});

	it("a part listed twice is a problem, and the part beside it is still listed", () => {
		const sources = {
			"a.js": registerText("compute", 1),
			"b.js": registerText("storage", 2),
		};
		const { list, problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(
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
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"], ["storage", "a.js"]),
			read: readFrom({ "a.js": registerText("compute", 1) }),
		});
		assert.deepEqual(problems, [
			"part storage: the file a.js is listed under another name",
		]);
	});

	it("a part whose file is missing is a problem naming the file", () => {
		const { list, problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "gone.js"]),
			read: readFrom({}),
		});
		assert.deepEqual(problems, ["part compute: no file gone.js"]);
		assert.deepEqual(list, []);
	});

	it("a name that is not kebab-case is a problem", () => {
		for (const name of ["Compute", "a b", "a--b", "", undefined]) {
			const { problems } = listParts({
				budgets: TEST_BUDGETS,
				parts: partsOf([name, "a.js"]),
				read: readFrom({ "a.js": registerText("compute", 1) }),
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
			budgets: TEST_BUDGETS,
			parts: { out: "parts", files: [{ name: "compute" }] },
			read: readFrom({}),
		});
		assert.deepEqual(problems, ["part compute: it has no source"]);
	});

	it("a script that registers nothing is a problem", () => {
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": "// empty\n" }),
		});
		assert.deepEqual(problems, ["part compute: its script registers nothing"]);
	});

	it("a script that registers two contents is a problem", () => {
		const text = registerText("compute", 1) + registerText("compute", 2);
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": text }),
		});
		assert.deepEqual(problems, [
			"part compute: its script registers 2 contents, not one",
		]);
	});

	it("a script that registers another name is a problem naming it", () => {
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": registerText("storage", 1) }),
		});
		assert.deepEqual(problems, [
			"part compute: its script registers the name storage",
		]);
	});

	it("a script that throws is a problem naming the error", () => {
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": "throw new Error('broken');" }),
		});
		assert.deepEqual(problems, ["part compute: its script throws: broken"]);
	});

	it("a script that reaches for the page is a problem, not a crash of the build", () => {
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": 'document.title = "x";' }),
		});
		assert.equal(problems.length, 1);
		assert.match(problems[0], /^part compute: its script throws: /);
	});

	it("a content with no JSON form is a problem", () => {
		const { problems } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({
				"a.js": "window.CTales.parts.register('compute', () => 1);",
			}),
		});
		assert.deepEqual(problems, ["part compute: its content has no JSON form"]);
	});

	it("a build.json whose parts hold no files, no out or an out that leaves dist is a problem", () => {
		const read = readFrom({});
		const bad = [
			{ out: "parts", files: [] },
			{ files: [] },
			{ out: "/parts", files: [{ name: "a", source: "a.js" }] },
			{ out: "parts/", files: [{ name: "a", source: "a.js" }] },
			{ out: "../parts", files: [{ name: "a", source: "a.js" }] },
		];
		for (const parts of bad)
			assert.ok(
				listParts({ budgets: TEST_BUDGETS, parts, read }).problems.length >= 1,
				JSON.stringify(parts),
			);
		assert.deepEqual(
			listParts({ budgets: TEST_BUDGETS, parts: null, read }).problems,
			["parts: build.json gives no object"],
		);
	});

	it("readPart gives the content of a script that registers its own name once", () => {
		assert.deepEqual(
			readPart({ name: "compute", text: registerText("compute", { a: 1 }) })
				.content,
			{ a: 1 },
		);
	});
});

describe("the budget of a first load", () => {
	it("holds measured bytes including a stylesheet beside fonts but excluding font files", (t) => {
		const root = mkdtempSync(join(tmpdir(), "parts-weight-"));
		t.after(() => rmSync(root, { recursive: true }));
		const html = '<link rel="stylesheet" href="shared/fonts/face.css">';
		const css = "@font-face { src: url(face.woff2); }";
		mkdirSync(join(root, "shared/fonts"), { recursive: true });
		writeFileSync(join(root, "index.html"), html);
		writeFileSync(join(root, "shared/fonts/face.css"), css);
		writeFileSync(join(root, "shared/fonts/face.woff2"), "x".repeat(1000));
		const { bytes } = firstLoad(join(root, "index.html"), { dist: root });
		const expected = Buffer.byteLength(html + css);
		assert.equal(bytes, expected);
		const pages = [{ page: "index.html", bytes }];
		assert.deepEqual(
			weighFirstLoads(pages, "game", { default: expected, sites: {} }),
			[],
		);
		assert.deepEqual(
			weighFirstLoads(pages, "game", { default: expected - 1, sites: {} }),
			[
				`index.html: its first load is ${expected} bytes without the fonts, over the budget of ${expected - 1}`,
			],
		);
	});
	const PAGE = "cloudballoon/index.html";

	it("a page one byte below 500 KB and on it passes, and one byte above is over", () => {
		for (const [bytes, over] of [
			[FIVE_HUNDRED_KILOBYTES - 1, false],
			[FIVE_HUNDRED_KILOBYTES, false],
			[FIVE_HUNDRED_KILOBYTES + 1, true],
		]) {
			const problems = weighFirstLoads(
				[pageOf(PAGE, bytes)],
				undefined,
				TEST_BUDGETS,
			);
			assert.deepEqual(
				problems,
				over
					? [
							`${PAGE}: its first load is ${bytes} bytes without the fonts, over the budget of ${FIVE_HUNDRED_KILOBYTES}`,
						]
					: [],
				`${bytes} bytes`,
			);
		}
	});

	it("the page's own bytes are in its first load", () => {
		const problems = weighFirstLoads(
			[pageOf(PAGE, FIVE_HUNDRED_KILOBYTES + 1)],
			undefined,
			TEST_BUDGETS,
		);
		assert.equal(problems.length, 1);
	});

	it("each page is weighed by itself, and only the heavy one is named", () => {
		const problems = weighFirstLoads(
			[
				pageOf("a/index.html", PAGE_BYTES),
				pageOf("a/two.html", FIVE_HUNDRED_KILOBYTES + 1),
			],
			undefined,
			TEST_BUDGETS,
		);
		assert.equal(problems.length, 1);
		assert.match(problems[0], /^a\/two\.html: /);
	});

	it("no page at all weighs nothing, and is no problem", () => {
		assert.deepEqual(weighFirstLoads([], undefined, TEST_BUDGETS), []);
	});
});

describe("the parts written into dist", () => {
	const makeRoot = () => {
		const root = mkdtempSync(join(tmpdir(), "parts-test-"));
		mkdirSync(join(root, "src"));
		writeFileSync(
			join(root, "src", "compute.js"),
			registerText("compute", { q: [1, 2] }),
		);
		writeFileSync(
			join(root, "src", "storage.js"),
			registerText("storage", STORAGE_CONTENT),
		);
		mkdirSync(join(root, "scripts/check/weight"), { recursive: true });
		writeFileSync(
			join(root, "scripts/check/weight/budgets.json"),
			JSON.stringify({ default: FIVE_HUNDRED_KILOBYTES, sites: {} }),
		);
		mkdirSync(join(root, "dist"));
		return root;
	};
	const parts = partsOf(
		["storage", "src/storage.js"],
		["compute", "src/compute.js"],
	);
	const light = [pageOf("a/index.html", PAGE_BYTES)];

	it("the selected root supplies the part budget", (t) => {
		const root = makeRoot();
		t.after(() => rmSync(root, { recursive: true }));
		const dist = join(root, "dist");
		const source = "src/big.js";
		writeFileSync(join(root, source), partOfSize(100));
		const budget = join(root, "scripts/check/weight/budgets.json");
		writeFileSync(budget, JSON.stringify({ default: 99, sites: {} }));
		const rejected = writeParts({
			root,
			dist,
			parts: partsOf(["big", source]),
			pages: [],
		});
		assert.deepEqual(rejected.problems, [
			"part big: 100 bytes, over the budget of 99 a part",
		]);
		assert.deepEqual(rejected.files, []);
		writeFileSync(budget, JSON.stringify({ default: 100, sites: {} }));
		const accepted = writeParts({
			root,
			dist,
			parts: partsOf(["big", source]),
			pages: [],
		});
		assert.deepEqual(accepted.problems, []);
		assert.equal(readFileSync(join(dist, "parts/big.js")).length, 100);
	});

	it("N037 Sunset can write a 512,000-byte part but one extra byte prevents the build from writing any parts", () => {
		for (const bytes of [511999, 512000, 512001]) {
			const root = makeRoot();
			try {
				const dist = join(root, "cloudsunset", "dist");
				const source = "src/big.js";
				writeFileSync(join(root, source), partOfSize(bytes));
				const { problems, files } = writeParts({
					root,
					dist,
					parts: partsOf(["big", source]),
					pages: light,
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
						readFileSync(join(dist, "parts", "big.js")).length,
						bytes,
					);
				}
			} finally {
				rmSync(root, { recursive: true });
			}
		}
	});

	it("each part is copied byte for byte into the out folder, with parts.json and parts.js beside", () => {
		const root = makeRoot();
		try {
			const { list, files, problems } = writeParts({
				root,
				dist: join(root, "dist"),
				parts,
				pages: light,
			});
			assert.deepEqual(problems, []);
			assert.deepEqual(files, [
				"parts/compute.js",
				"parts/storage.js",
				"parts/parts.json",
				"parts/parts.js",
			]);
			assert.equal(
				readFileSync(join(root, "dist", "parts", "compute.js"), "utf8"),
				readFileSync(join(root, "src", "compute.js"), "utf8"),
			);
			assert.deepEqual(
				JSON.parse(
					readFileSync(join(root, "dist", "parts", "parts.json"), "utf8"),
				),
				{ parts: list },
			);
			assert.equal(
				readFileSync(join(root, "dist", "parts", "parts.js"), "utf8"),
				renderListScript(list),
			);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("parts.js declares the list to the loader, as a page opened from a file runs it", () => {
		const root = makeRoot();
		try {
			const { list } = writeParts({
				root,
				dist: join(root, "dist"),
				parts,
				pages: light,
			});
			const declared = [];
			vm.runInNewContext(
				readFileSync(join(root, "dist", "parts", "parts.js"), "utf8"),
				{
					window: {
						CTales: { parts: { declare: (items) => declared.push(items) } },
					},
				},
			);
			assert.equal(declared.length, 1);
			assert.deepEqual(JSON.parse(JSON.stringify(declared[0])), list);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("two writes of the same parts give the same bytes", () => {
		const root = makeRoot();
		try {
			writeParts({ root, dist: join(root, "dist"), parts, pages: light });
			const first = ["parts.json", "parts.js"].map((file) =>
				readFileSync(join(root, "dist", "parts", file), "utf8"),
			);
			writeParts({ root, dist: join(root, "dist"), parts, pages: light });
			assert.deepEqual(
				["parts.json", "parts.js"].map((file) =>
					readFileSync(join(root, "dist", "parts", file), "utf8"),
				),
				first,
			);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("a part missing writes nothing and says so", () => {
		const root = makeRoot();
		try {
			const missing = partsOf(
				["storage", "src/storage.js"],
				["gone", "src/gone.js"],
			);
			const { files, problems } = writeParts({
				root,
				dist: join(root, "dist"),
				parts: missing,
				pages: light,
			});
			assert.deepEqual(problems, ["part gone: no file src/gone.js"]);
			assert.deepEqual(files, []);
			assert.equal(existsSync(join(root, "dist", "parts")), false);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("a page over the budget writes nothing and names the page", () => {
		const root = makeRoot();
		try {
			const heavy = [pageOf("a/index.html", FIVE_HUNDRED_KILOBYTES + 1)];
			const { files, problems } = writeParts({
				root,
				dist: join(root, "dist"),
				parts,
				pages: heavy,
			});
			assert.equal(problems.length, 1);
			assert.match(
				problems[0],
				/^a\/index\.html: its first load is 512001 bytes/,
			);
			assert.deepEqual(files, []);
			assert.equal(existsSync(join(root, "dist", "parts")), false);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("a part twice and a part over budget are both said in one run", () => {
		const root = makeRoot();
		try {
			writeFileSync(
				join(root, "src", "big.js"),
				partOfSize(FIVE_HUNDRED_KILOBYTES + 1),
			);
			const faulty = partsOf(
				["compute", "src/compute.js"],
				["compute", "src/compute.js"],
				["big", "src/big.js"],
			);
			const { problems } = writeParts({
				root,
				dist: join(root, "dist"),
				parts: faulty,
				pages: light,
			});
			assert.equal(problems.length, 2);
			assert.match(problems[0], /^part compute: listed twice$/);
			assert.match(
				problems[1],
				/^part big: 512001 bytes, over the budget of 512000 a part$/,
			);
		} finally {
			rmSync(root, { recursive: true });
		}
	});

	it("the checksum a list holds is the SHA-256 of the JSON text of the content, as another tool computes it", () => {
		const { list } = listParts({
			budgets: TEST_BUDGETS,
			parts: partsOf(["compute", "a.js"]),
			read: readFrom({ "a.js": registerText("compute", { q: [1, 2] }) }),
		});
		assert.equal(
			list[0].checksum,
			createHash("sha256").update('{"q":[1,2]}').digest("hex"),
		);
	});
});
