// Keep route policy cases independent of changes to the published phrases.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readWebSearchRuleFindings } from "../../../../check/web-search-rules/web-search-rules.mjs";

const CATALOGUE = "src/shared/locales/search.mjs";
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
	readWebSearchRuleFindings(catalogue, CATALOGUE);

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
			CATALOGUE +
				": Missing or invalid Search the web rule answer._rules.pick.single.late",
		],
		rules: 43,
	});
});

it("refuses an unknown section kind", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.section._rules["unlisted-form"] = "explain";
	assert.deepEqual(inspect(catalogue), {
		findings: [
			CATALOGUE + ": Unknown Search the web rule section._rules.unlisted-form",
		],
		rules: 45,
	});
});

it("names an absent phrase and the phrase that no route uses", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.entry._rules.rename.renamed.renamed = "missing";
	assert.deepEqual(inspect(catalogue), {
		findings: [
			CATALOGUE +
				": entry._rules.rename.renamed.renamed: Missing Search the web word or rule entry.phrases.missing",
			CATALOGUE + ": Unused Search the web phrase entry.phrases.transition",
		],
		rules: 44,
	});
});

it("refuses a slot that would draw an unseen field in every visible answer", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.answer.template = ANSWER_TEMPLATE + " {hidden}";
	const paths = ["pick.single", "pick.pair", "aloud.single"].flatMap((route) =>
		["right", "wrong", "late"].map((verdict) => route + "." + verdict),
	);
	assert.deepEqual(inspect(catalogue), {
		findings: [
			CATALOGUE + ": " + ANSWER_SLOTS,
			...paths.map(
				(path) =>
					CATALOGUE +
					": answer._rules." +
					path +
					": Unknown Search the web slot hidden",
			),
		],
		rules: 44,
	});
});

it("requires the answer slot even when all remaining fields render safely", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.answer.template = "{context} {ask} {picked} {phrase}";
	assert.deepEqual(inspect(catalogue), {
		findings: [CATALOGUE + ": " + ANSWER_SLOTS],
		rules: 44,
	});
});

it("refuses a rename address that cannot fit", () => {
	const catalogue = buildCatalogue();
	catalogue.webSearch.entry.phrases.transition = "é".repeat(1400);
	assert.deepEqual(inspect(catalogue), {
		findings: [
			CATALOGUE +
				": entry._rules.rename.renamed.renamed: Search the web entry question cannot fit the address length cap",
		],
		rules: 44,
	});
});
