import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import {
	describePageBuild,
	runChangedPages,
} from "../../../../report/changed-pages/changed-pages.mjs";
import { buildPageResourceGraph } from "../../../../shared/delivery/build-page-resource-graph.mjs";
import { prepareDeliveryBytes } from "../../../../shared/testing/fixtures/delivery-byte-values.mjs";

const REFERENCE_REVISION_CASE_INSENSITIVE_PATTERN = /reference|revision/i;

const HAS_NO_BUILT_HTML_PATTERN = /has no built HTML/;

const LOCAL_SVG_FIXTURE_INDEX_HTML_PATTERN = /local\.svg.+fixture\/index\.html/;

const reference = "/prepared-reference";

const candidate = "/prepared-candidate";

const output = "/prepared-addresses/changed.txt";

const fixturePage = "fixture/index.html";

const revision = "accepted";

const build = (root, entries, { product = "fixture", manifest } = {}) => {
	const dist = join(root, "dist");
	const pages = Object.keys(entries).filter((path) => path.endsWith(".html"));
	return {
		root,
		dist,
		product,
		pages,
		manifest,
		...prepareDeliveryBytes(dist, entries),
	};
};

const prepareComparison = (before, after) => {
	const builds = new Map([
		[before.root, before],
		[after.root, after],
	]);
	const references = new Map([
		[reference, before.root],
		[revision, before.root],
	]);
	const opened = [];
	const closed = [];
	const lists = new Map();
	const readPaths = [];
	const readBuilds = [];
	const lines = [];
	const problems = [];
	const effects = {
		openReference: (selection, root) => {
			opened.push({ selection, root });
			const prepared = references.get(selection);
			if (!prepared) throw Error(`unknown reference ${selection}`);
			return { root: prepared, close: () => closed.push(prepared) };
		},
		readSites: (root) => [builds.get(root).product],
		listPages: (root) => builds.get(root).pages,
		readBuild: (root, product, { isKnown, historical, options }) => {
			readBuilds.push({ root, product, historical: Boolean(historical) });
			if (!isKnown) return { pages: [] };
			const delivery = builds.get(root);
			const graph = buildPageResourceGraph(
				delivery.dist,
				delivery.manifest ?? {},
				{
					...options,
					files: delivery,
				},
			);
			return describePageBuild(delivery.dist, delivery.pages, graph);
		},
		readReportPath: (path) => path,
		writeList: (path, text) => lists.set(path, text),
		writeChanges: (text) => lines.push(text),
		writeProblem: (line) => problems.push(line),
		files: {
			isFile: (path) =>
				[...builds.values()].some((delivery) => delivery.hasFile(path)),
			readBytes: (path) => {
				readPaths.push(path);
				const delivery = [...builds.values()].find((item) =>
					item.hasFile(path),
				);
				return delivery.readBytes(path);
			},
		},
	};
	return {
		builds,
		references,
		opened,
		closed,
		lists,
		readPaths,
		readBuilds,
		lines,
		problems,
		run: (args) => runChangedPages(args, effects),
		compare: (selection, product, flags = []) =>
			runChangedPages(
				[product, `--root=${after.root}`, `--against=${selection}`, ...flags],
				effects,
			),
	};
};

it("lists exactly the consumers of changed and removed resources, changed HTML and new pages", () => {
	const shared = {
		"cloud/a.html":
			'<link rel="stylesheet" href="look.css?v=1"><a href="b.html">Next</a>',
		"cloud/look.css": '@import "nested/font.css";',
		"cloud/nested/font.css": '@font-face{src:url("local%20face.woff2")}',
		"cloud/b.html": '<a href="a.html">Back</a><img src="old.svg">',
		"cloud/c.html": '<a href="old.svg">Download</a><a href="b.html">Next</a>',
		"cloud/d.html": '<div data-base="parts/" data-part="one"></div>',
	};
	const manifest = { parts: { out: "cloud/parts", files: [{ name: "one" }] } };
	const before = build(
		reference,
		{
			...shared,
			"cloud/nested/local face.woff2": "before",
			"cloud/parts/one.js": "before",
			"cloud/old.svg": "<svg/>",
			"cloud/gone.html": "<p>Gone</p>",
			"cloud/same.html": "<p>Same</p>",
		},
		{ product: "cloud", manifest },
	);
	const after = build(
		candidate,
		{
			...shared,
			"cloud/nested/local face.woff2": "after",
			"cloud/parts/one.js": "after",
			"cloud/new.html": "<p>New</p>",
			"cloud/same.html": "<p>Same</p><!-- changed bytes -->",
		},
		{ product: "cloud", manifest },
	);
	const ready = prepareComparison(before, after);

	assert.equal(ready.compare(reference, "cloud", [`--list=${output}`]), 0);
	assert.equal(
		ready.lists.get(output),
		"cloud/a.html\ncloud/b.html\ncloud/d.html\ncloud/new.html\ncloud/same.html\n",
	);
	assert.deepEqual(ready.problems, [
		"gone: cloud/gone.html",
		"changed-pages: 6 pages compared, 5 changed, 1 gone",
	]);
});

it("compares the products present on either side when asked for all sites", () => {
	const ready = prepareComparison(
		build(
			reference,
			{ "before/index.html": "<p>Before</p>" },
			{ product: "before" },
		),
		build(
			candidate,
			{ "after/index.html": "<p>After</p>" },
			{ product: "after" },
		),
	);

	assert.equal(ready.compare(reference, "all"), 0);
	assert.deepEqual(ready.lines, ["after/index.html\n"]);
	assert.deepEqual(ready.problems, [
		"gone: before/index.html",
		"changed-pages: 1 pages compared, 1 changed, 1 gone",
	]);
});

it("reports an unknown site and closes the comparison reference", () => {
	const ready = prepareComparison(
		build(reference, { [fixturePage]: "<p>Before</p>" }),
		build(candidate, { [fixturePage]: "<p>After</p>" }),
	);
	assert.equal(ready.compare(reference, "unknown"), 2);
	assert.deepEqual(ready.problems, ["changed-pages: Unknown site: unknown"]);
	assert.deepEqual(ready.closed, [reference]);
});

it("reports a missing comparison argument before opening a reference", () => {
	const ready = prepareComparison(build(reference, {}), build(candidate, {}));
	assert.equal(ready.run(["fixture"]), 2);
	assert.deepEqual(ready.problems, [
		"changed-pages: Give a site or all and --against=<folder|revision>",
	]);
	assert.deepEqual(ready.opened, []);
});

it("finds the build directly under the supplied reference folder", () => {
	const direct = build(reference, { [fixturePage]: "<p>Local build</p>" });
	const nested = build(join(reference, "src/site"), {
		[fixturePage]: "<p>Other build</p>",
	});
	const ready = prepareComparison(
		direct,
		build(candidate, { [fixturePage]: "<p>Local build</p>" }),
	);
	ready.builds.set(nested.root, nested);
	assert.equal(ready.compare(reference, "fixture"), 0);
	assert.deepEqual(ready.lines, [""]);
	assert.deepEqual(
		ready.readBuilds.map(({ root }) => root),
		[reference, candidate],
	);
	assert.deepEqual(ready.problems, [
		"changed-pages: 1 pages compared, 0 changed, 0 gone",
	]);
});

it("reads a Git build tree at the site root and fails for an unbuilt reference", () => {
	const ready = prepareComparison(
		build(reference, { [fixturePage]: "<p>Before</p>" }),
		build(candidate, { [fixturePage]: "<p>After</p>" }),
	);
	assert.equal(ready.compare(revision, "fixture"), 0);
	assert.deepEqual(ready.opened, [{ selection: revision, root: candidate }]);
	assert.deepEqual(ready.lines, [`${fixturePage}\n`]);

	assert.equal(ready.compare(join(candidate, "unknown"), "fixture"), 2);
	assert.match(
		ready.problems.at(-1),
		REFERENCE_REVISION_CASE_INSENSITIVE_PATTERN,
	);
	const unbuilt = build("/unbuilt-reference", {});
	ready.builds.set(unbuilt.root, unbuilt);
	ready.references.set("unbuilt", unbuilt.root);
	assert.equal(ready.compare("unbuilt", "fixture"), 2);
	assert.match(ready.problems.at(-1), HAS_NO_BUILT_HTML_PATTERN);
	assert.deepEqual(ready.closed, [reference, unbuilt.root]);
});

it("reads only the local Git build tree when the site is inside a larger checkout", () => {
	const local = join(candidate, "products/site");
	const ready = prepareComparison(
		build(reference, { [fixturePage]: "<p>Local build</p>" }),
		build(local, { [fixturePage]: "<p>Local build</p>" }),
	);
	const outer = build(candidate, { [fixturePage]: "<p>Other build</p>" });
	ready.builds.set(outer.root, outer);
	assert.equal(ready.compare(revision, "fixture"), 0);
	assert.deepEqual(ready.opened, [{ selection: revision, root: local }]);
	assert.deepEqual(ready.lines, [""]);
	assert.deepEqual(ready.problems, [
		"changed-pages: 1 pages compared, 0 changed, 0 gone",
	]);
});

it("refuses an empty change list when both builds miss the same local resource", () => {
	const entries = { [fixturePage]: '<img src="local.svg">' };
	const before = build(reference, entries);
	const after = build(candidate, entries);
	const ready = prepareComparison(before, after);
	ready.lists.set(output, "prior receipt\n");
	const compare = () =>
		ready.compare(reference, "fixture", [`--list=${output}`]);

	assert.equal(compare(), 2);
	assert.deepEqual(ready.lines, []);
	assert.match(ready.problems[0], LOCAL_SVG_FIXTURE_INDEX_HTML_PATTERN);
	assert.equal(ready.lists.get(output), "prior receipt\n");
	before.put("fixture/local.svg", "<svg/>");
	assert.equal(compare(), 0);
	assert.equal(ready.lists.get(output), `${fixturePage}\n`);
	after.put("fixture/local.svg", "<svg/>");
	assert.equal(compare(), 0);
	assert.equal(ready.lists.get(output), "");
});
