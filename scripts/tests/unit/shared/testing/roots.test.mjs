import assert from "node:assert/strict";
import { it, describe, after } from "node:test";
import {
	flag,
	listArrivalMotions,
	pageAndRest,
	registry as readSiteRegistry,
	resolveCandidateRoot,
	roots,
	ROOT,
	sweepOf,
} from "../../../../shared/testing/roots.mjs";
import { SITES } from "../../../../../src/sites.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const AGAINST_DESIGN_PATTERN = /--against.*--design/;

const NO_DESIGN_FOLDER_PATTERN = /no design folder: \/design/;

const MISSING_BUILT_PAGE_PATTERN = /Missing built page/;

const EXAMPLE_MISSING_HTML_PATTERN = /example\/missing\.html/;

const page = "example/path/index.html";

const resolvedRoots = (...args) => {
	let result;
	assert.doesNotThrow(() => {
		result = roots(...args);
	});
	assert.ok(result);
	return result;
};

const resolvedUrl = (root, pagePath, address) => {
	let result;
	assert.doesNotThrow(() => {
		result = root.url(pagePath, address);
	});
	return result;
};

it("keeps the first explicitly supplied flag value and uses a fallback for an absent flag", () => {
	assert.equal(
		flag(["--root=/one", "--root=/two"], "root", "/default"),
		"/one",
	);
	assert.equal(flag(["--name=site"], "root", "/default"), "/default");
});

it("resolves the selected candidate root and defaults to the current tree", () => {
	assert.equal(
		resolveCandidateRoot("/checkout/review/../review"),
		"/checkout/review",
	);
	assert.equal(resolveCandidateRoot(), ROOT);
});

it("keeps the state's page for a query or an anchor of it", () => {
	assert.deepEqual(pageAndRest(page, "?dialog=areas#parts"), {
		page,
		rest: "?dialog=areas#parts",
	});
	assert.deepEqual(pageAndRest(page, "#parts"), { page, rest: "#parts" });
	assert.deepEqual(pageAndRest(page, ""), { page, rest: "" });
});

it("takes the page a whole address names, with its query and its anchor", () => {
	assert.deepEqual(pageAndRest(page, "example/index.html?dialog=areas#parts"), {
		page: "example/index.html",
		rest: "?dialog=areas#parts",
	});
	assert.deepEqual(pageAndRest(page, "example/index.html"), {
		page: "example/index.html",
		rest: "",
	});
});

it("requires an explicit comparison build or design", () => {
	assert.throws(() => roots("example", []), AGAINST_DESIGN_PATTERN);
	assert.throws(
		() => roots("example", ["--design=/design"], { hasPath: () => false }),
		NO_DESIGN_FOLDER_PATTERN,
	);
});

it("opens only the candidate build when the caller asks for no comparison", () => {
	const { a, b, rootB, known } = resolvedRoots(
		"example",
		["--root=/checkout"],
		{
			comparison: false,
			openReference: () => assert.fail("Unexpected reference"),
		},
	);
	assert.equal(a, null);
	assert.equal(rootB, "/checkout");
	assert.deepEqual(known, []);
	assert.equal(
		resolvedUrl(b, page, "?dialog=areas"),
		"file:///checkout/dist/example/path/index.html?dialog=areas",
	);
});

it("opens a registered state at its original address and an absent state at its design address", () => {
	const calls = [];
	const { a, b, known, done } = resolvedRoots(
		"example",
		["--against=before", "--root=/checkout"],
		{
			openReference: (...args) => {
				calls.push(args);
				return { root: "/reference", close: () => calls.push("closed") };
			},
			buildRoot: (root, site) => `${root}/src/apps/${site}/dist`,
			checkBuilt: (path) => calls.push(path),
			readAddresses: () => new Set([`${page}#known`]),
		},
	);
	const registered = {
		page,
		state: "#known",
		design: "example/index.html#previous",
	};
	const absent = { ...registered, state: "#absent" };
	assert.deepEqual(known, [`${page}#known`]);
	assert.equal(
		resolvedUrl(a, page, a.address(registered)),
		"file:///reference/src/apps/example/dist/example/path/index.html#known",
	);
	assert.equal(
		resolvedUrl(a, page, a.address(absent)),
		"file:///reference/src/apps/example/dist/example/index.html#previous",
	);
	assert.equal(
		resolvedUrl(b, page, b.address(absent)),
		"file:///checkout/dist/example/path/index.html#absent",
	);
	done();
	assert.deepEqual(calls, [
		["before", "/checkout"],
		"/reference/src/apps/example/dist/example",
		"closed",
	]);
});

it("closes a rejected reference and opens a design folder without reading a registry", () => {
	const calls = [];
	assert.throws(
		() =>
			roots("example", ["--against=before"], {
				openReference: () => ({
					root: "/reference",
					close: () => calls.push("closed"),
				}),
				buildRoot: () => "/reference/dist",
				checkBuilt: () => {
					throw new Error("Missing built page");
				},
				readAddresses: () => assert.fail("Unexpected registry"),
			}),
		MISSING_BUILT_PAGE_PATTERN,
	);
	assert.deepEqual(calls, ["closed"]);
	const { a, known } = resolvedRoots("example", ["--design=/design"], {
		hasPath: (path) => path === "/design",
	});
	assert.deepEqual(known, []);
	assert.equal(a.name, "the design");
	assert.equal(
		resolvedUrl(a, page, a.address({ page, design: "#previous" })),
		"file:///design/example/path/index.html#previous",
	);
});

const registry = {
	pages: { "example/index.html": {}, "example/card.html": {} },
};

it("sweeps every page of the registry where the site names no sample", () => {
	assert.deepEqual(sweepOf(registry, null), [
		"example/index.html",
		"example/card.html",
	]);
});

it("sweeps the sample the site names, in its order", () => {
	const sample = ["example/card.html", "example/index.html"];
	assert.deepEqual(sweepOf(registry, sample), sample);
});

it("refuses a sample page the registry does not hold, naming it", () => {
	assert.throws(
		() => sweepOf(registry, ["example/missing.html"]),
		EXAMPLE_MISSING_HTML_PATTERN,
	);
});

// The browser suite names one case after each arrival, and one repeated name stops the whole suite from starting.
it("lists the arrival motions of every site once each", () => {
	for (const site of Object.keys(SITES)) {
		const names = listArrivalMotions(readSiteRegistry(site)).map(
			({ name }) => name,
		);
		assert.deepEqual(names, [...new Set(names)], site);
	}
});

const CARD = "cloudsoup/storage/amazon-s3/index.html";

const MOVED = {
	page: CARD,
	state: "",
	design: "cloudsoup/storage/index.html#amazon-s3",
};

const made = [];

const copyWith = (states, historical = false) => {
	const dir = buildTestScratch("roots-test-");
	made.push(dir);
	const output = historical
		? join(dir, "src/apps/cloudsoup/dist/cloudsoup")
		: join(dir, "dist/cloudsoup");
	mkdirSync(output, { recursive: true });
	writeFileSync(join(output, "index.html"), "<p>Page</p>");
	const source = join(dir, historical ? "src/apps" : "src", "cloudsoup");
	mkdirSync(source, { recursive: true });
	writeFileSync(
		join(source, "page-registry.json"),
		JSON.stringify({
			pages: {},
			states: states.map((state) => ({
				page: "cloudsoup/storage/index.html",
				state,
			})),
		}),
	);
	return dir;
};

describe("roots", () => {
	after(() => {
		for (const dir of made) rmSync(dir, { recursive: true, force: true });
	});

	it("opens the relocated product build when a caller only captures that build", () => {
		const copy = copyWith([""]);
		const { a, b, done } = roots("cloudsoup", [`--root=${copy}`], {
			comparison: false,
		});
		assert.equal(a, null);
		assert.equal(
			b.url(MOVED.page, b.address(MOVED)),
			pathToFileURL(join(copy, "dist", CARD)).href,
		);
		done();
	});

	it("opens a root whose registry lacks the state at the page its design names, and the build at its own", () => {
		const copy = copyWith([""]);
		const { a, b, done } = roots("cloudsoup", [`--against=${copy}`]);
		assert.equal(
			a.url(MOVED.page, a.address(MOVED)),
			`${pathToFileURL(join(copy, "dist/cloudsoup/storage/index.html")).href}#amazon-s3`,
		);
		assert.ok(
			b
				.url(MOVED.page, b.address(MOVED))
				.endsWith("/dist/cloudsoup/storage/amazon-s3/index.html"),
		);
		done();
	});

	it("opens a root whose registry holds the state at the state's own page", () => {
		const copy = copyWith([""], true);
		const { a, done } = roots("cloudsoup", [`--against=${copy}`]);
		const known = {
			page: "cloudsoup/storage/index.html",
			state: "",
			design: "cloudsoup/index.html",
		};
		assert.ok(
			a
				.url(known.page, a.address(known))
				.endsWith("/src/apps/cloudsoup/dist/cloudsoup/storage/index.html"),
		);
		done();
	});
});
