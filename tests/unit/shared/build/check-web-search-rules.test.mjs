import assert from "node:assert/strict";
import { it } from "node:test";
import { checkWebSearchRules } from "../../../../src/shared/build/check-web-search-rules.mjs";
import { readFixtureLocale } from "../../../support/shared/read-family-markup.mjs";

it("the search catalogue permits declared omissions and reports unexpected omissions in route order", () => {
	const catalogue = readFixtureLocale("search").webSearch;
	assert.deepEqual(checkWebSearchRules(catalogue), { findings: [], rules: 44 });
	catalogue.section._rules.use = "works";
	catalogue.section._rules.settings = "omitLink";
	assert.deepEqual(checkWebSearchRules(catalogue), {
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

	const { findings } = checkWebSearchRules(catalogue);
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
	assert.deepEqual(Object.keys(section._rules).sort(), [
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
	assert.deepEqual(Object.keys(entry._rules).sort(), [
		"entry",
		"rename",
		"version",
	]);
	assert.deepEqual(Object.keys(entry._rules.entry).sort(), [
		"end-date-set",
		"no-new-customers",
		"shut-down",
	]);
	assert.deepEqual(Object.keys(entry._rules.version).sort(), [
		"end-date-set",
		"no-new-customers",
		"shut-down",
	]);
	assert.deepEqual(Object.keys(entry._rules.rename), ["renamed"]);
});
