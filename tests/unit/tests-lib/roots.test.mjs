// Unit tests of the roots the browser tests compare (tests/lib/roots.mjs), for a state whose address moved. Claims,
// from docs/development/tests.md:
//   1. A state's address in a root is its own state, or, in a root whose registry does not hold the state (its page and
//      its state: the same state of another page is another state), its `design`.
//   2. A `design` is a query and an anchor of the state's own page (`?state=timeout`), or a whole address that names
//      another page (`cloudsoup/storage/index.html#amazon-s3`): the root opens that page.
//   3. A state's own address, and a design of its own page, open the state's page.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { pageAndRest, roots, sweepOf } from "../../lib/roots.mjs";

const CARD = "cloudsoup/storage/amazon-s3/index.html";
const MOVED = {
	page: CARD,
	state: "",
	design: "cloudsoup/storage/index.html#amazon-s3",
};
const made = [];

// a copy of the repository holding a site's registry, whose states are `states`
function copyWith(states, historical = false) {
	const dir = mkdtempSync(join(tmpdir(), "roots-test-"));
	made.push(dir);
	const output = historical
		? join(dir, "src/apps/cloudsoup/dist/cloudsoup")
		: join(dir, "dist/cloudsoup");
	mkdirSync(output, { recursive: true });
	writeFileSync(join(output, "index.html"), "<p>Page</p>");
	const source = join(dir, historical ? "src/apps" : "src", "cloudsoup");
	mkdirSync(source, { recursive: true });
	writeFileSync(
		join(source, "pages.json"),
		JSON.stringify({
			pages: {},
			states: states.map((state) => ({
				page: "cloudsoup/storage/index.html",
				state,
			})),
		}),
	);
	return dir;
}

describe("pageAndRest", () => {
	it("keeps the state's page for a query or an anchor of it", () => {
		assert.deepEqual(pageAndRest(CARD, "?drawer=open#amazon-s3--parts"), {
			page: CARD,
			rest: "?drawer=open#amazon-s3--parts",
		});
		assert.deepEqual(pageAndRest(CARD, ""), { page: CARD, rest: "" });
	});

	it("takes the page a whole address names, with its query and its anchor", () => {
		assert.deepEqual(
			pageAndRest(
				CARD,
				"cloudsoup/storage/index.html?drawer=open#ov-file-system",
			),
			{
				page: "cloudsoup/storage/index.html",
				rest: "?drawer=open#ov-file-system",
			},
		);
		assert.deepEqual(pageAndRest(CARD, "cloudsoup/storage/index.html"), {
			page: "cloudsoup/storage/index.html",
			rest: "",
		});
	});
});

describe("roots", () => {
	after(() => {
		for (const dir of made) rmSync(dir, { recursive: true, force: true });
	});

	it("requires an explicit comparison build or design", () => {
		assert.throws(() => roots("cloudsoup", []), /--against.*--design/);
	});

	it("MV.05 opens the relocated product build when a caller only captures that build", () => {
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

describe("sweepOf", () => {
	const reg = {
		pages: { "a/index.html": {}, "a/b/index.html": {}, "a/c/index.html": {} },
	};

	it("sweeps every page of the registry where the site names no sample", () => {
		assert.deepEqual(sweepOf(reg, null), [
			"a/index.html",
			"a/b/index.html",
			"a/c/index.html",
		]);
	});

	it("sweeps the sample the site names, in its order", () => {
		assert.deepEqual(sweepOf(reg, ["a/c/index.html", "a/index.html"]), [
			"a/c/index.html",
			"a/index.html",
		]);
	});

	it("refuses a sample page the registry does not hold, naming it", () => {
		assert.throws(() => sweepOf(reg, ["a/d/index.html"]), /a\/d\/index\.html/);
	});
});
