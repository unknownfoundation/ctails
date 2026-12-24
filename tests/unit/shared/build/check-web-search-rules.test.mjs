import { WEB_SEARCH_SITE_ROUTES } from "../../../../src/sites.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkWebSearchRules } from "../../../../src/shared/build/check-web-search-rules.mjs";
import { readFixtureLocale } from "../../../support/shared/read-family-markup.mjs";
import { calculateTextOrder } from "../../../../scripts/shared/repository/calculate-text-order.mjs";

const ROUTES = "_rules";

const ANSWER_TEMPLATE = "{context} {ask} {answer} {picked} {phrase}";

const ANSWER_SLOTS =
	"answer.template must bind each of context, ask, answer, picked, phrase";

const buildCatalogue = () => {
	const verdict = () => ({ right: "clue", wrong: "clue", late: "clue" });
	const retirement = () => ({
		"end-date-set": {
			named: "review",
			"none-named": "review",
			"not-recorded": "review",
		},
		"shut-down": {
			named: "review",
			"none-named": "review",
			"not-recorded": "review",
		},
		"no-new-customers": {
			named: "review",
			"none-named": "review",
			"not-recorded": "review",
		},
	});
	return {
		webSearch: {
			answer: {
				template: ANSWER_TEMPLATE,
				picked: "Your pick was {pick}.",
				phrases: { clue: "What clue decides it?" },
				[ROUTES]: {
					pick: { single: verdict(), pair: verdict() },
					aloud: { single: { ...verdict(), unmarked: "omitLink" } },
				},
			},
			section: {
				template: "{service} {subHeading} {parent} {items} {phrase}",
				phrases: { explain: "Explain the example." },
				[ROUTES]: {
					use: "omitLink",
					else: "omitLink",
					"how-it-works": "explain",
					requirements: "explain",
					access: "explain",
					connectivity: "explain",
					limits: "explain",
					"best-practices": "explain",
					comps: "explain",
					settings: "explain",
					types: "explain",
					comparison: "explain",
					"what-is-paid-for": "explain",
					"what-makes-the-bill-grow": "explain",
					"cost-against-a-neighbour": "explain",
				},
			},
			entry: {
				template: "{service} ({state}) {destination} {phrase}",
				phrases: { review: "What happens now?", transition: "What changed?" },
				[ROUTES]: {
					entry: retirement(),
					version: retirement(),
					rename: { renamed: { renamed: "transition" } },
				},
			},
		},
	};
};

const inspect = (catalogue = buildCatalogue()) =>
	checkWebSearchRules(catalogue.webSearch, WEB_SEARCH_SITE_ROUTES);

it("the search catalogue permits declared omissions and reports unexpected omissions in route order", () => {
	const catalogue = readFixtureLocale("search").webSearch;
	assert.deepEqual(checkWebSearchRules(catalogue, WEB_SEARCH_SITE_ROUTES), {
		findings: [],
		rules: 44,
	});
	catalogue.section._rules.use = "works";
	catalogue.section._rules.settings = "omitLink";
	assert.deepEqual(checkWebSearchRules(catalogue, WEB_SEARCH_SITE_ROUTES), {
		findings: [
			"Missing or invalid Search the web rule section._rules.use",
			"Missing or invalid Search the web rule section._rules.settings",
			"Unused Search the web phrase section.phrases.settings",
		],
		rules: 44,
	});
});

it("reports unknown routes, malformed templates and phrases that cannot produce a search", () => {
	const catalogue = readFixtureLocale("search").webSearch;
	catalogue.section.template =
		"{service} {subHeading} {parent} {items} {bogus}";
	catalogue.answer.picked = "(picked {pick} {extra})";
	catalogue.entry._rules.retired = "shell";
	catalogue.section.phrases[catalogue.section._rules.settings] =
		"configure {unresolved}";

	const { findings } = checkWebSearchRules(catalogue, WEB_SEARCH_SITE_ROUTES);
	for (const expected of [
		"section.template must bind each of service, subHeading, parent, items, phrase",
		"answer.picked must bind the pick",
		"Unknown Search the web rule entry._rules.retired",
		`Invalid Search the web phrase section.phrases.${catalogue.section._rules.settings}`,
	]) {
		assert.ok(findings.includes(expected), findings.join("\n"));
	}
	assert.ok(
		findings.some((finding) => finding.startsWith("section._rules.settings: ")),
		findings.join("\n"),
	);
});

it("characterizes the family search catalogue's section kinds and retirement statuses", () => {
	const { section, entry } = readFixtureLocale("search").webSearch;
	assert.deepEqual(Object.keys(section._rules).sort(calculateTextOrder), [
		"access",
		"best-practices",
		"comparison",
		"comps",
		"connectivity",
		"cost-against-a-neighbour",
		"else",
		"how-it-works",
		"limits",
		"requirements",
		"settings",
		"types",
		"use",
		"what-is-paid-for",
		"what-makes-the-bill-grow",
	]);
	assert.deepEqual(Object.keys(entry._rules).sort(calculateTextOrder), [
		"entry",
		"rename",
		"version",
	]);
	assert.deepEqual(Object.keys(entry._rules.entry).sort(calculateTextOrder), [
		"end-date-set",
		"no-new-customers",
		"shut-down",
	]);
	assert.deepEqual(Object.keys(entry._rules.version).sort(calculateTextOrder), [
		"end-date-set",
		"no-new-customers",
		"shut-down",
	]);
	assert.deepEqual(Object.keys(entry._rules.rename), ["renamed"]);
});

it("accepts every section, verdict and retirement route using synthetic phrases", () => {
	assert.deepEqual(inspect(), { findings: [], rules: 44 });
});

it("requires a separate route for a timeout", () => {
	const catalogue = buildCatalogue();
	const { late: _removed, ...routes } =
		catalogue.webSearch.answer._rules.pick.single;
	catalogue.webSearch.answer._rules.pick.single = routes;
	assert.deepEqual(inspect(catalogue), {
		findings: [
			"Missing or invalid Search the web rule answer._rules.pick.single.late",
		],
		rules: 43,
	});
});

it("refuses an unknown section kind", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.section._rules["unlisted-form"] = "explain";
	assert.deepEqual(inspect(catalogue), {
		findings: ["Unknown Search the web rule section._rules.unlisted-form"],
		rules: 45,
	});
});

it("names an absent phrase and the phrase that no route uses", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.entry._rules.rename.renamed.renamed = "missing";
	assert.deepEqual(inspect(catalogue), {
		findings: [
			"entry._rules.rename.renamed.renamed: Missing Search the web word or rule entry.phrases.missing",
			"Unused Search the web phrase entry.phrases.transition",
		],
		rules: 44,
	});
});

it("refuses a slot that would draw an unseen field in every visible answer", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.answer.template = `${ANSWER_TEMPLATE} {hidden}`;
	const paths = ["pick.single", "pick.pair", "aloud.single"].flatMap((route) =>
		["right", "wrong", "late"].map((verdict) => `${route}.${verdict}`),
	);
	assert.deepEqual(inspect(catalogue), {
		findings: [
			ANSWER_SLOTS,
			...paths.map(
				(path) => `answer._rules.${path}: Unknown Search the web slot hidden`,
			),
		],
		rules: 44,
	});
});

it("requires the answer slot even when all remaining fields render safely", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.answer.template = "{context} {ask} {picked} {phrase}";
	assert.deepEqual(inspect(catalogue), {
		findings: [ANSWER_SLOTS],
		rules: 44,
	});
});

it("refuses a rename address that cannot fit", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.entry.phrases.transition = "é".repeat(1400);
	assert.deepEqual(inspect(catalogue), {
		findings: [
			"entry._rules.rename.renamed.renamed: Search the web entry question cannot fit the address length cap",
		],
		rules: 44,
	});
});
