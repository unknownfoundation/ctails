import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import {
	buildAssembledSite,
	buildCompleteSite,
} from "../../../../build/site/build-assembled-site.mjs";
import { calculateFirstLoadWeight } from "../../../../shared/delivery/first-load-weight.mjs";
import { renderListScript } from "../../../../shared/delivery/write-parts.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import {
	assemblyRoot,
	balloon,
	buildFixturePageSettings,
	buildPreviousInventory,
	buildSiteFixture,
	part,
	partFile,
	partIndex,
	parts,
	products,
	renderInlineCatalogue,
	TEST_SETTINGS,
} from "./fixtures/assembly-values.mjs";

const PARTS_ABSENT_JS_PATTERN = /parts\/absent\.js/;
const FOUR_PRODUCT_SUMMARY_PATTERN =
	/^site: 4 products, \d+ shared files, \d+ files total$/;
const MISSING_BUILD_INVENTORY_PATTERN = /missing build inventory/;
const BUILD_INVENTORY_MISMATCH_PATTERN =
	/files differ from the build inventory.*move the folder aside or remove it/;
const UNRECOGNIZED_BUILD_DESTINATION_PATTERN =
	/output must be empty or contain a CTales build.*move the folder aside or remove it/;
const MISSING_LOCAL_RESOURCE_OWN_WOFF2_PATTERN =
	/missing local resource.*own\.woff2/;
const FOUR_PRODUCT_BUILD_SUMMARY_PATTERN =
	/^site: 4 products, \d+ shared files, \d+ files total/m;
const FILES_DIFFER_FROM_THE_BUILD_INVENTORY_PATTERN =
	/files differ from the build inventory/;
const SHARED_RESOURCES_MAY_BE_STALE_PATTERN = /shared resources may be stale/;
const CLOUDFOREST_INDEX_HTML_PATTERN = /cloudforest.*index\.html/;
const MISSING_CLOUDBALLOON_PARTS_DATA_JS_PATTERN =
	/missing.*cloudballoon\/parts\/data\.js/;
const OUTPUT_OVERLAPS_PATTERN = /output overlaps/;
const OUTPUT_MUST_BE_EMPTY_OR_CONTAIN_CTALES_BUILD_PATTERN =
	/output must be empty or contain a CTales build/;
const PARTS_JSON_PART_DATA_ITS_SCRIPT_THROWS_PATTERN =
	/parts\/parts\.json: part data: its script throws/;
const CLOUDBALLOON_SOUND_JS_PATTERN = /cloudballoon\/sound\.js/;
const MISSING_CLOUDFOREST_DECK_HTML_PATTERN =
	/missing.*cloudforest\/deck\.html/;

const readDelivery = (files, folder) =>
	Object.fromEntries(
		files
			.readdirSync(folder, { recursive: true })
			.map((path) => [path, join(folder, path)])
			.filter(([, path]) => files.lstatSync(path).isFile())
			.map(([name, path]) => [name, files.readFileSync(path)]),
	);

const prepareCompleteBuild = () => {
	const ready = buildSiteFixture();
	const dist = join(ready.root, "dist");
	const scratch = join(ready.root, "scratch");
	ready.mkdirSync(scratch);
	const inputs = readDelivery(ready, dist);
	let summary;
	assert.doesNotThrow(() => {
		summary = ready.assemble(dist);
	});
	assert.equal(typeof summary, "string");
	assert.match(summary, FOUR_PRODUCT_SUMMARY_PATTERN);
	assert.ok(ready.existsSync(join(dist, TEST_SETTINGS.delivery.inventoryFile)));
	const accepted = readDelivery(ready, dist);
	const built = [];
	const writeProduct = (root, product) => {
		assert.equal(root, ready.root);
		built.push(product);
		for (const [path, bytes] of Object.entries(inputs)) {
			if (!(path.startsWith(`${product}/`) || path.startsWith("shared/")))
				continue;
			const pathInBuild = join(dist, path);
			ready.mkdirSync(dirname(pathInBuild), { recursive: true });
			ready.writeFileSync(pathInBuild, bytes);
		}
	};
	const run = (effects = {}) =>
		buildCompleteSite(
			ready.root,
			{},
			{
				...TEST_SETTINGS,
				assembly: {
					...ready.assembly,
					scratchParent: () => scratch,
					buildProduct: writeProduct,
					...effects,
				},
			},
		);
	return { ready, dist, scratch, accepted, built, writeProduct, run };
};

it("restores every accepted byte when the second product fails or the final delivery is invalid", () => {
	for (const problem of ["product refused", "validation refused"]) {
		const { ready, dist, scratch, accepted, built, writeProduct, run } =
			prepareCompleteBuild();
		const effects =
			problem === "product refused"
				? {
						buildProduct(root, product) {
							writeProduct(root, product);
							if (product === "cloudforest") throw new Error(problem);
						},
					}
				: {
						checkCatalogue() {
							throw new Error(problem);
						},
					};
		assert.throws(() => run(effects), { message: problem });
		assert.deepEqual(
			built,
			problem === "product refused"
				? ["cloudballoon", "cloudforest"]
				: ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"],
		);
		assert.deepEqual(readDelivery(ready, dist), accepted);
		assert.deepEqual(ready.readdirSync(scratch), []);
	}
});

it("keeps the previous complete delivery in scratch when restoration fails", () => {
	const { ready, dist, scratch, accepted, run } = prepareCompleteBuild();
	assert.throws(
		() =>
			run({
				buildProduct() {
					throw new Error("build refused");
				},
				files: {
					...ready.assembly.files,
					renameSync(from, to) {
						if (to === dist) throw new Error("cannot restore delivery");
						ready.renameSync(from, to);
					},
				},
			}),
		{ message: "cannot restore delivery" },
	);
	assert.equal(ready.existsSync(dist), false);
	const [build] = ready.readdirSync(scratch);
	assert.deepEqual(
		readDelivery(ready, join(scratch, build, "previous")),
		accepted,
	);
});

it("rebuilds a stale distribution and clears scratch after the complete delivery passes", () => {
	const { ready, dist, scratch, accepted, run } = prepareCompleteBuild();
	const file = join(dist, TEST_SETTINGS.delivery.inventoryFile);
	ready.writeFileSync(
		file,
		JSON.stringify({
			hashes: JSON.parse(ready.readFileSync(file)),
			stale: true,
		}),
	);
	const line = run();
	assert.equal(typeof line, "string");
	assert.match(line, FOUR_PRODUCT_SUMMARY_PATTERN);
	assert.deepEqual(readDelivery(ready, dist), accepted);
	assert.deepEqual(ready.readdirSync(scratch), []);
});

it("adds a product to a partial delivery without writing a complete inventory", () => {
	const ready = buildSiteFixture();
	const dist = join(ready.root, "dist");
	const product = "cloudsoup";
	const productFolder = join(dist, product);
	ready.rmSync(productFolder, { recursive: true });
	const build = () => {
		ready.mkdirSync(productFolder);
		ready.writeFileSync(join(productFolder, "index.html"), "new Soup page");
	};
	ready.rebuild(product, build);
	assert.equal(
		ready.existsSync(join(dist, TEST_SETTINGS.delivery.inventoryFile)),
		false,
	);
	assert.ok(ready.existsSync(join(productFolder, "index.html")));
	assert.equal(
		ready.readFileSync(join(productFolder, "index.html"), "utf8"),
		"new Soup page",
	);

	ready.writeFileSync(join(dist, "unknown.txt"), "unrelated");
	assert.throws(
		() => ready.rebuild(product, assert.fail),
		MISSING_BUILD_INVENTORY_PATTERN,
	);
});

it("uses the page registry path declared by the product", () => {
	const {
		root,
		out,
		registrations,
		readFileSync,
		copyFileSync,
		unlinkSync,
		assemble,
	} = buildSiteFixture();
	const original = join(root, "src/cloudforest/page-registry.json");
	const declared = "src/cloudforest/delivered-pages.json";

	copyFileSync(original, join(root, declared));
	unlinkSync(original);
	registrations.cloudforest.pageRegistry = declared;
	assemble();

	assert.equal(
		readFileSync(join(out, "cloudforest/deck.html"), "utf8"),
		"deck",
	);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("the assembled site", () => {
	it("refuses assembly when the selected tree has no site root", () => {
		const fixture = buildSiteFixture();
		const registry = join(assemblyRoot, "src/sites.mjs");
		assert.throws(
			() =>
				buildAssembledSite(assemblyRoot, fixture.out, {
					...TEST_SETTINGS,
					assembly: {
						...fixture.assembly,
						readRegistry: (selectedRoot) => {
							throw Error(`missing ${join(selectedRoot, "src/sites.mjs")}`);
						},
					},
				}),
			(error) => error.message.includes(registry),
		);
	});

	it("checks part sizes against the selected assembly root’s budget", () => {
		const { out, assemble, readFileSync, existsSync } = buildSiteFixture();
		const bytes = Buffer.byteLength(part);

		const budgets = { default: bytes - 1, sites: {} };

		assert.throws(
			() => assemble(out, { ...TEST_SETTINGS, budgets }),
			new RegExp(`part data: ${bytes} bytes, over the budget of ${bytes - 1}`),
		);
		assert.equal(existsSync(out), false);
		budgets.default = bytes;
		assemble(out, { ...TEST_SETTINGS, budgets });
		assert.equal(
			readFileSync(join(out, "cloudballoon/parts", partFile), "utf8"),
			part,
		);
	});

	it("replaces an intact older build with the current inventory", () => {
		const { root, out, record, hashes, assemble, writeFileSync, readFileSync } =
			buildPreviousInventory();
		const sources = Object.fromEntries(
			Object.keys(hashes).map((path) => [
				path,
				{ product: path.split("/")[0], file: `old/${path}` },
			]),
		);

		writeFileSync(record, JSON.stringify({ hashes, sources }));

		const changed = "new home";

		writeFileSync(join(root, "dist/cloudsoup/index.html"), changed);
		assemble();
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			changed,
		);
		assert.deepEqual(JSON.parse(readFileSync(record, "utf8")), {
			...hashes,
			"cloudsoup/index.html": createHash("sha256")
				.update(changed)
				.digest("hex"),
		});
	});

	it("refuses to replace unrelated files even with an older build record", () => {
		const { out, record, hashes, assemble, writeFileSync, readFileSync } =
			buildPreviousInventory();
		const legacy = JSON.stringify({ hashes, sources: {} });

		writeFileSync(record, legacy);

		const note = join(out, "keep.txt");

		writeFileSync(note, "keep");
		assert.throws(() => assemble(), BUILD_INVENTORY_MISMATCH_PATTERN);
		assert.equal(readFileSync(note, "utf8"), "keep");
		assert.equal(readFileSync(record, "utf8"), legacy);
	});

	it("refuses an unrecognised or unreadable inventory and tells the developer how to proceed", () => {
		const { out, assemble, writeFileSync, readFileSync } = buildSiteFixture();

		assemble();

		const record = join(out, ".ctales-build.json");

		for (const bad of ["{}", "not JSON"]) {
			writeFileSync(record, bad);
			assert.throws(() => assemble(), UNRECOGNIZED_BUILD_DESTINATION_PATTERN);
			assert.equal(readFileSync(record, "utf8"), bad);
			assert.equal(
				readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
				"cloudsoup",
			);
		}
	});

	it("requires the local font a retained stylesheet names", () => {
		const { root, out, assemble, writeFileSync, readFileSync, unlinkSync } =
			buildSiteFixture();
		const dist = join(root, "dist");

		writeFileSync(
			join(dist, "cloudsoup/index.html"),
			'<link rel="stylesheet" href="own.css">',
		);
		writeFileSync(
			join(dist, "cloudsoup/own.css"),
			"@font-face { src: url(own.woff2); }",
		);

		const font = join(dist, "cloudsoup/own.woff2");

		writeFileSync(font, "font bytes");
		assemble();
		assert.equal(
			readFileSync(join(out, "cloudsoup/own.woff2"), "utf8"),
			"font bytes",
		);
		unlinkSync(font);
		assert.throws(() => assemble(), MISSING_LOCAL_RESOURCE_OWN_WOFF2_PATTERN);
		assert.equal(
			readFileSync(join(out, "cloudsoup/own.woff2"), "utf8"),
			"font bytes",
		);
	});

	it("assembly keeps both consumers of a shared asset and removes an obsolete page", () => {
		const {
			root,
			out,
			assemble,
			writeFileSync,
			readFileSync,
			unlinkSync,
			existsSync,
		} = buildSiteFixture();

		const asset = "shared/logos/mark.svg";
		const mark =
			'<svg xmlns="http://www.w3.org/2000/svg"><title>Mark</title></svg>';
		const consumers = ["cloudforest", "cloudsoup"];
		const page = `<img src="../${asset}" alt="Mark">`;
		const dist = join(root, "dist");
		writeFileSync(join(dist, asset), mark);

		for (const product of consumers)
			writeFileSync(join(dist, product, "index.html"), page);

		const retired = "cloudforest/retired.html";
		const standalone = join(root, "dist", retired);

		writeFileSync(standalone, "<p>Retired</p>");

		assemble();
		assert.ok(existsSync(join(out, retired)));
		unlinkSync(standalone);

		assert.match(assemble(), FOUR_PRODUCT_BUILD_SUMMARY_PATTERN);
		assert.equal(existsSync(join(out, retired)), false);
		assert.equal(readFileSync(join(out, asset), "utf8"), mark);
		for (const product of consumers)
			assert.equal(
				readFileSync(join(out, product, "index.html"), "utf8"),
				page,
			);
	});

	it("copies each product tree and all distinct logos from the shared tree", () => {
		const {
			root,
			out,
			assemble,
			writeFileSync,
			readFileSync,
			findScriptAddress,
			readdirSync,
		} = buildSiteFixture();
		const bytes = Buffer.from([0, 128, 255]);

		writeFileSync(join(root, "dist/shared/fonts/shared.woff2"), bytes);
		assemble();
		assert.deepEqual(
			readdirSync(out).sort(calculateTextOrder),
			[
				...products,
				"index.html",
				"shared",
				".ctales-build.json",
				"robots.txt",
			].sort(calculateTextOrder),
		);
		assert.deepEqual(
			readdirSync(join(out, "shared/logos")).sort(calculateTextOrder),
			products.map((product) => `${product}.svg`).sort(calculateTextOrder),
		);
		for (const product of products) {
			assert.equal(
				readFileSync(join(out, product, "index.html"), "utf8"),
				product === "cloudballoon"
					? product + renderInlineCatalogue({ storage: ["one", "two"] })
					: product,
			);
			assert.equal(
				readFileSync(
					findScriptAddress(join(out, product, "parts/data.js")),
					"utf8",
				),
				product === "cloudballoon" ? part : "nested part",
			);
			assert.equal(
				readFileSync(join(out, "shared/logos", `${product}.svg`), "utf8"),
				product,
			);
		}
		assert.deepEqual(
			readFileSync(join(out, "shared/fonts/shared.woff2")),
			bytes,
		);
	});

	it("reports the same delivered file bytes for a product and a custom export", () => {
		const { root, out, assemble, writeFileSync, readFileSync, statSync } =
			buildSiteFixture();
		const page = "cloudforest/index.html";
		const address = "cloudforest/packed.css";
		const html = '<link rel="stylesheet" href="packed.css">';
		const css = "@layer cloud;\n@layer cloud {\nbody{color:green}\n}\n";
		const dist = join(root, "dist");
		writeFileSync(join(dist, address), css);
		writeFileSync(join(dist, page), html);

		const measure = (folder) => {
			const weight = calculateFirstLoadWeight(join(folder, page), {
				dist: folder,
				includeLazyImages: false,
				readFileSize: (file) => statSync(file, { throwIfNoEntry: false })?.size,
				readText: (file) => readFileSync(file, "utf8"),
			});
			assert.deepEqual(weight.missing, []);
			assert.equal(weight.bytes, Buffer.byteLength(html + css));
			return [...weight.sizes].map(([file, size]) => [
				relative(folder, file),
				size,
			]);
		};
		const standalone = measure(dist);
		assert.deepEqual(standalone, [
			[page, Buffer.byteLength(html)],
			[address, Buffer.byteLength(css)],
		]);
		for (const destination of [out, join(root, "assembled-probe")]) {
			assemble(destination);
			assert.equal(readFileSync(join(destination, address), "utf8"), css);
			assert.deepEqual(measure(destination), standalone);
		}
	});

	it("assembly inventories every delivered file by its published bytes", () => {
		const { out, assemble, readFileSync, readdirSync } = buildSiteFixture();

		assemble();
		assert.equal(
			readFileSync(join(out, "cloudsoup/index.html"), "utf8"),
			"cloudsoup",
		);

		const inventory = ".ctales-build.json";
		const files = readdirSync(out, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => relative(out, join(entry.parentPath, entry.name)))
			.filter((file) => file !== inventory);
		const expected = Object.fromEntries(
			files.map((file) => [
				file,
				createHash("sha256")
					.update(readFileSync(join(out, file)))
					.digest("hex"),
			]),
		);

		assert.deepEqual(
			JSON.parse(readFileSync(join(out, inventory), "utf8")),
			expected,
		);
	});

	it("refuses changed shared bytes in the publication and leaves an earlier export intact", () => {
		const { root, out, assemble, writeFileSync, readFileSync } =
			buildSiteFixture();
		const dist = join(root, "dist");

		assemble(dist);
		assemble();
		writeFileSync(join(dist, "shared/fonts/shared.woff2"), "different");
		assert.throws(
			() => assemble(),
			FILES_DIFFER_FROM_THE_BUILD_INVENTORY_PATTERN,
		);
		assert.equal(
			readFileSync(join(out, "shared/fonts/shared.woff2"), "utf8"),
			"same",
		);
	});

	it("default assembly leaves the product and shared files in place", () => {
		const { root, assemble, statSync, existsSync } = buildSiteFixture();
		const dist = join(root, "dist");
		const paths = ["cloudsoup/index.html", "shared/fonts/shared.woff2"];
		const originalInodes = paths.map((path) => statSync(join(dist, path)).ino);

		assemble(dist);
		assert.deepEqual(
			paths.map((path) => statSync(join(dist, path)).ino),
			originalInodes,
		);
		assert.ok(existsSync(join(dist, ".ctales-build.json")));
	});

	it("a product rebuild marks the publication stale and refuses an export until the whole site is rebuilt", () => {
		const { root, out, assemble, rebuild, readFileSync, existsSync } =
			buildSiteFixture();
		const dist = join(root, "dist");

		assemble(dist);
		rebuild("cloudsoup", (sourceRoot, site) => {
			assert.equal(sourceRoot, root);
			assert.equal(site, "cloudsoup");
		});

		assert.equal(
			JSON.parse(readFileSync(join(dist, ".ctales-build.json"), "utf8")).stale,
			true,
		);
		assert.throws(() => assemble(dist), SHARED_RESOURCES_MAY_BE_STALE_PATTERN);
		assert.throws(() => assemble(), SHARED_RESOURCES_MAY_BE_STALE_PATTERN);
		assert.equal(existsSync(out), false);
	});

	it("drops a retired file on rebuild and refuses a missing product home", () => {
		const { root, out, assemble, readFileSync, unlinkSync, existsSync } =
			buildSiteFixture();

		assemble();
		unlinkSync(join(root, "dist/cloudforest/parts/data.js"));
		assemble();
		assert.equal(existsSync(join(out, "cloudforest/parts/data.js")), false);
		unlinkSync(join(root, "dist/cloudforest/index.html"));
		assert.throws(() => assemble(), CLOUDFOREST_INDEX_HTML_PATTERN);
		assert.equal(
			readFileSync(join(out, "cloudforest/index.html"), "utf8"),
			"cloudforest",
		);
	});

	it("refuses a missing declared part and keeps the previous publication", () => {
		const { root, out, assemble, readFileSync, unlinkSync } =
			buildSiteFixture();

		assemble();
		unlinkSync(join(root, "dist/cloudballoon/parts", partFile));
		assert.throws(() => assemble(), MISSING_CLOUDBALLOON_PARTS_DATA_JS_PATTERN);
		assert.equal(
			readFileSync(join(out, "cloudballoon/parts", partFile), "utf8"),
			part,
		);
	});

	for (const index of [partIndex, "parts.json"]) {
		it(`refuses a missing loader index (${index}) and keeps the previous publication`, () => {
			const { root, out, assemble, unlinkSync, existsSync } =
				buildSiteFixture();

			assemble();
			unlinkSync(join(root, balloon, "parts", index));
			assert.throws(
				() => assemble(),
				new RegExp(`parts/${index === partIndex ? "parts.js" : index}`),
			);
			assert.ok(existsSync(join(out, "cloudballoon/parts", index)));
		});
	}

	it("refuses a missing part named by the loader index", () => {
		const { root, out, assemble, writeFileSync, existsSync } =
			buildSiteFixture();
		const missingParts = [{ ...parts[0], file: "absent.js" }];

		writeFileSync(
			join(root, balloon, "parts/parts.json"),
			JSON.stringify({ parts: missingParts }),
		);
		writeFileSync(
			join(root, balloon, "parts", partIndex),
			renderListScript(missingParts),
		);
		assert.throws(() => assemble(), PARTS_ABSENT_JS_PATTERN);
		assert.equal(existsSync(out), false);
	});

	it("refuses a part that the loader index names but that does not parse", () => {
		const { root, out, assemble, writeFileSync, existsSync } =
			buildSiteFixture();

		writeFileSync(
			join(root, balloon, "parts", partFile),
			"invalid JavaScript(",
		);
		assert.throws(
			() => assemble(),
			PARTS_JSON_PART_DATA_ITS_SCRIPT_THROWS_PATTERN,
		);
		assert.equal(existsSync(out), false);
	});

	for (const [kind, file] of [
		["scripts", "balloon.js"],
		["styles", "balloon.css"],
	]) {
		it(`refuses a missing declared output for ${kind}`, () => {
			const { out, manifests, assemble, existsSync } = buildSiteFixture();
			const manifest = buildFixturePageSettings();

			manifests.set("cloudballoon", {
				...manifest,
				[kind]: {
					out: `cloudballoon/${file}`,
					...(kind === "scripts" && { entry: "src/cloudballoon/app.mjs" }),
				},
			});
			assert.throws(() => assemble(), new RegExp(file));
			assert.equal(existsSync(out), false);
		});
	}

	it("refuses a missing local page dependency", () => {
		const { root, out, assemble, writeFileSync, existsSync } =
			buildSiteFixture();

		writeFileSync(
			join(root, balloon, "index.html"),
			'<script src="sound.js"></script>',
		);
		assert.throws(() => assemble(), CLOUDBALLOON_SOUND_JS_PATTERN);
		assert.equal(existsSync(out), false);
	});

	it("refuses a missing declared page before publishing", () => {
		const { root, out, assemble, unlinkSync, existsSync } = buildSiteFixture();

		unlinkSync(join(root, "dist/cloudforest/deck.html"));
		assert.throws(() => assemble(), MISSING_CLOUDFOREST_DECK_HTML_PATTERN);
		assert.equal(existsSync(out), false);
	});

	it("does not look for a declared page the product left out with a record of its data", () => {
		const { root, out, assembly, unlinkSync, existsSync } = buildSiteFixture();
		const leaves = (product, feature) =>
			product === "cloudforest" && feature === "reference";
		const withLeftOut = {
			...assembly,
			readFeatures: () => ({
				hasFeature: (product, feature) =>
					assembly.readFeatures().hasFeature(product, feature) ||
					leaves(product, feature),
			}),
			readLeftOutPages: () => ["cloudforest/deck.html"],
		};

		unlinkSync(join(root, "dist/cloudforest/deck.html"));
		assert.throws(
			() => buildAssembledSite(root, out, { ...TEST_SETTINGS, assembly }),
			MISSING_CLOUDFOREST_DECK_HTML_PATTERN,
		);
		buildAssembledSite(root, out, { ...TEST_SETTINGS, assembly: withLeftOut });
		assert.equal(existsSync(join(out, "cloudforest/index.html")), true);
		assert.equal(existsSync(join(out, "cloudforest/deck.html")), false);
	});

	for (const [label, plant] of [
		[
			"an extra file",
			({ out, writeFileSync }) =>
				writeFileSync(join(out, "cloudsoup/notes.txt"), "keep"),
		],
		[
			"a replaced file",
			({ out, writeFileSync }) =>
				writeFileSync(join(out, "cloudsoup/index.html"), "keep"),
		],
		[
			"an extra directory",
			({ out, mkdirSync }) => mkdirSync(join(out, "extras")),
		],
		[
			"a symlink",
			({ out, root, symlinkSync }) =>
				symlinkSync(join(root, "src"), join(out, "extras")),
		],
	]) {
		it(`refuses ${label} inside an existing publication`, () => {
			const fixture = buildSiteFixture();
			const { out, assemble, readdirSync, readFileSync } = fixture;

			assemble();
			plant(fixture);

			const files = readdirSync(out, { recursive: true }).sort();
			const home = readFileSync(join(out, "cloudsoup/index.html"));

			assert.throws(
				() => assemble(),
				OUTPUT_MUST_BE_EMPTY_OR_CONTAIN_CTALES_BUILD_PATTERN,
			);
			assert.deepEqual(readdirSync(out, { recursive: true }).sort(), files);
			assert.deepEqual(readFileSync(join(out, "cloudsoup/index.html")), home);
		});
	}

	it("leaves an unrelated destination and the app inputs intact", () => {
		const {
			root,
			assemble,
			writeFileSync,
			readFileSync,
			mkdirSync,
			existsSync,
		} = buildSiteFixture();
		const elsewhere = join(root, "elsewhere");
		mkdirSync(elsewhere);
		writeFileSync(join(elsewhere, "keep.txt"), "keep");

		assert.throws(
			() => assemble(elsewhere),
			OUTPUT_MUST_BE_EMPTY_OR_CONTAIN_CTALES_BUILD_PATTERN,
		);
		assert.equal(readFileSync(join(elsewhere, "keep.txt"), "utf8"), "keep");

		const dist = join(root, "dist");

		assert.throws(() => assemble(join(dist, "copy")), OUTPUT_OVERLAPS_PATTERN);
		assert.equal(existsSync(join(dist, "copy")), false);
	});
});
