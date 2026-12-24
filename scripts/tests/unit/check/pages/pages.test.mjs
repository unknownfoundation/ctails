import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runPages } from "../../../../check/pages.mjs";
import { readRegisteredAddresses } from "../../../../../tests/browser/shared/support/addresses/registered-addresses.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspect = (files, { args = [] } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const report = runPages(context);
	return { ...report, last: report.lines.at(-1) };
};

const PAGE = "soup/index.html";

const SECOND_PAGE = "soup/search/index.html";

const REGISTRY = "src/soup/page-registry.json";

const buildPageRegistry = (states, params = { q: "a query" }) => ({
	pages: { [PAGE]: { name: "Home", is: "the page", params } },
	states,
});

const buildTree = (
	states = [{ page: PAGE, state: "?q=1", shows: "a result" }],
	params,
) => ({
	"src/soup/page-registry.json": buildPageRegistry(states, params),
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("pages check", () => {
	it("ends green where the registry agrees with its states, naming the states and pages read", () => {
		const result = inspect(buildTree());

		assert.equal(result.code, 0);
		assert.equal(result.last, "pages: 1 states read, 1 pages read, 0 findings");
	});

	it("ends red, naming a reason for each unit, where no page-registry.mjs holds a state or a page", () => {
		const result = inspect({
			"src/soup/page-registry.json": { pages: {}, states: [] },
		});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"pages: read no states: no page-registry.mjs holds a state",
			),
		);
		assert.ok(
			result.lines.includes(
				"pages: read no pages: no page-registry.mjs describes a page",
			),
		);
	});

	it("reports malformed JSON at the registry path with a terminal count", () => {
		const result = inspect({ [REGISTRY]: "{" }, { args: ["soup"] });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith(`pages: ${REGISTRY}: invalid JSON (`),
			),
			result.stderr,
		);
		assert.equal(
			result.last,
			"pages: 0 states read, 0 pages read, 3 findings in soup",
		);
	});

	for (const [name, stateRow, problem] of [
		["missing state", { page: PAGE }, "state must be a string"],
		["numeric state", { page: PAGE, state: 1 }, "state must be a string"],
		["missing page", { state: "" }, "page must be a nonempty string"],
		["null row", null, "must be an object"],
	]) {
		it(`reports a ${name} at its state index with a terminal count`, () => {
			const valid = { page: PAGE, state: "?q=1", shows: "Results" };
			const run = (rows) =>
				inspect({ [REGISTRY]: buildPageRegistry(rows) }, { args: ["soup"] });
			const result = run([valid, stateRow]);

			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				`pages: ${REGISTRY}: states[1] ${problem}`,
				"pages: 2 states read, 1 pages read, 1 finding in soup",
			]);

			const lawful = run([valid, { page: PAGE, state: "", shows: "Home" }]);

			assert.equal(lawful.code, 0, lawful.stderr);
			assert.equal(
				lawful.last,
				"pages: 2 states read, 1 pages read, 0 findings in soup",
			);
		});
	}

	for (const [listing, problem, counts] of [
		[null, "must be an object", "0 states read, 0 pages read, 3 findings"],
		[
			{ pages: {}, states: {} },
			"states must be an array",
			"0 states read, 0 pages read, 3 findings",
		],
		[
			{ pages: [], states: [] },
			"pages must be an object",
			"0 states read, 0 pages read, 3 findings",
		],
		[
			buildPageRegistry([{ page: PAGE, state: "", shows: "Home" }], []),
			`pages["${PAGE}"].params must be an object`,
			"1 states read, 1 pages read, 1 finding",
		],
	]) {
		it(`reports that ${problem}`, () => {
			const result = inspect({ [REGISTRY]: JSON.stringify(listing) });

			assert.equal(result.code, 1, result.stderr);
			assert.ok(result.lines.includes(`pages: ${REGISTRY}: ${problem}`));
			assert.equal(result.last, `pages: ${counts}`);
		});
	}

	it("finds a state that uses a parameter its page does not describe", () => {
		const result = inspect(
			buildTree([{ page: PAGE, state: "?q=1&z=2", shows: "a result" }]),
		);

		assert.ok(
			result.lines.includes(
				'pages: src/soup/page-registry.json: the state "?q=1&z=2" uses "z", which the page does not describe',
			),
		);
	});

	it("finds a parameter no state uses", () => {
		const result = inspect(
			buildTree([{ page: PAGE, state: "", shows: "the page" }]),
		);

		assert.ok(
			result.lines.includes(
				`pages: src/soup/page-registry.json: the page ${PAGE} describes "q", and none of its states uses it`,
			),
		);
	});

	it("finds a state that does not say what it shows", () => {
		const result = inspect(buildTree([{ page: PAGE, state: "?q=1" }]));

		assert.ok(
			result.lines.includes(
				'pages: src/soup/page-registry.json: the state "?q=1" does not say what it shows',
			),
		);
	});

	it("names the app with no page registry", () => {
		const result = inspect({
			[REGISTRY]: buildPageRegistry([
				{ page: PAGE, state: "?q=1", shows: "Results" },
			]),
			"src/sunset/.keep": "",
		});

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"pages: src/sunset: no registry of pages (page-registry.mjs)",
			"pages: 1 states read, 1 pages read, 1 finding",
		]);
	});

	it("names the state whose page is absent from the registry", () => {
		const result = inspect(
			buildTree([
				{ page: PAGE, state: "?q=1", shows: "Results" },
				{ page: "soup/absent.html", state: "", shows: "Another page" },
			]),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`pages: ${REGISTRY}: a state on a page the registry does not describe: soup/absent.html`,
			"pages: 2 states read, 1 pages read, 1 finding",
		]);
	});

	it("names the page for which the registry declares no state", () => {
		const listing = buildPageRegistry([
			{ page: PAGE, state: "?q=1", shows: "Results" },
		]);

		listing.pages[SECOND_PAGE] = {};

		const result = inspect({ [REGISTRY]: listing });

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`pages: ${REGISTRY}: the page ${SECOND_PAGE} has no state`,
			"pages: 1 states read, 2 pages read, 1 finding",
		]);
	});

	it("counts a query parameter only on the page whose state uses it", () => {
		const listing = buildPageRegistry([
			{ page: PAGE, state: "?q=1", shows: "A result" },
			{ page: SECOND_PAGE, state: "#q", shows: "The search page" },
		]);

		listing.pages[SECOND_PAGE] = listing.pages[PAGE];

		const run = (states) =>
			inspect({
				"src/soup/page-registry.json": { ...listing, states },
			});
		const result = run(listing.states);

		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`pages: src/soup/page-registry.json: the page ${SECOND_PAGE} describes "q", and none of its states uses it`,
			"pages: 2 states read, 2 pages read, 1 finding",
		]);

		const lawful = run([
			...listing.states,
			{ page: SECOND_PAGE, state: "?q=1#q", shows: "A search result" },
		]);

		assert.equal(lawful.code, 0);
		assert.equal(lawful.last, "pages: 3 states read, 2 pages read, 0 findings");
	});
});

it("refuses an empty page registry even when a sibling has pages and states", () => {
	const result = inspect({
		[REGISTRY]: buildPageRegistry([
			{ page: PAGE, state: "?q=1", shows: "Results" },
		]),
		"src/sunset/page-registry.json": { pages: {}, states: [] },
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.ok(
		result.lines.includes(
			"pages: src/sunset/page-registry.json: registry has no pages",
		),
	);
	assert.ok(
		result.lines.includes(
			"pages: src/sunset/page-registry.json: registry has no states",
		),
	);
});

describe("page registry address identities", () => {
	const referencePage = "soup/index.html";
	const searchPage = "soup/search/index.html";
	const buildRegistry = (states, params = { q: "a query" }) => ({
		pages: { [referencePage]: { name: "Home", is: "the page", params } },
		states,
	});

	it("refuses a literal duplicate and identifies both state declarations", () => {
		const first = {
			page: referencePage,
			state: "?q=1#result",
			shows: "First result",
		};
		const otherStates = [
			{ page: referencePage, state: "?q=2#result", shows: "Another query" },
			{ page: referencePage, state: "?q=1#other", shows: "Another fragment" },
			{ ...first, page: searchPage },
		];
		const listing = buildRegistry([first, ...otherStates]);

		listing.pages[searchPage] = listing.pages[referencePage];

		const buildRegistryTree = (states) => ({
			"src/soup/page-registry.json": { ...listing, states },
		});
		const planted = buildRegistryTree([
			...listing.states,
			{ ...first, shows: "A second declaration" },
		]);
		const result = inspect(planted);

		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`pages: src/soup/page-registry.json: ${referencePage}?q=1#result declared in states[0] and states[4]`,
			"pages: 5 states read, 2 pages read, 1 finding",
		]);
		assert.throws(() => readRegisteredAddresses("soup", planted[REGISTRY]), {
			message: `soup: ${referencePage}?q=1#result declared in states[0] and states[4]`,
		});

		const restored = buildRegistryTree(listing.states);
		const lawful = inspect(restored);

		assert.equal(lawful.code, 0);
		assert.equal(lawful.last, "pages: 4 states read, 2 pages read, 0 findings");
		assert.deepEqual(readRegisteredAddresses("soup", restored[REGISTRY]), [
			{ page: referencePage, state: "" },
			{ page: searchPage, state: "" },
			...listing.states,
		]);
	});
});

const indexedRegistry = JSON.stringify({
	pages: { "/": {} },
	states: [{ page: "/", state: "", shows: "Home" }],
});

it("reports the distinct source files read by the check in its count line", () => {
	const files = {
		"src/cloudsoup/page-registry.json": indexedRegistry,
		"src/cloudsunset/page-registry.json": indexedRegistry,
		"src/cloudsunset/extra.json": "{}",
	};
	const context = buildCheckValues(files, undefined, {
		includeSourceCounts: true,
	});
	const report = runPages(context);

	assert.equal(report.code, 0, report.lines.join("\n"));
	assert.equal(
		report.lines.at(-1),
		"pages: 2 states read, 2 pages read, 0 findings, 2 source files",
	);
});

it("reads only page registries in the visible source tree", () => {
	const result = inspect({
		".gitignore": "src/local/\nsrc/forced/\n",
		"src/cloudsoup/page-registry.json": indexedRegistry,
		"src/forced/page-registry.json": indexedRegistry,
		"src/untracked/page-registry.json": indexedRegistry,
		"src/local/page-registry.json": "{",
	});

	assert.deepEqual(
		{ code: result.code, lines: result.lines },
		{ code: 0, lines: ["pages: 2 states read, 2 pages read, 0 findings"] },
	);
});
