import assert from "node:assert/strict";
import { it } from "node:test";
import { checkWebSearchRules } from "../../../../src/shared/build/check-web-search-rules.mjs";
import {
	SECTION_BY_LINE_KIND,
	SECTION_COMPARISON,
} from "../../../../src/cloudsoup/consts/record-kinds.mjs";
import {
	FORM_COMPONENTS,
	FORM_SETTINGS,
	FORM_TYPES,
} from "../../../../src/cloudsoup/engine/card-sections.mjs";
import {
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_RENAMED,
	GROUP_UNDATED,
	KIND_ENTRY,
	KIND_RENAME,
	KIND_VERSION,
} from "../../../../src/cloudsunset/consts/register-vocabulary.mjs";
import { readFixtureLocale } from "../read-family-markup.mjs";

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

it("keeps the family rules aligned with the section kinds and retirement moments the sites publish", () => {
	const { section, entry } = readFixtureLocale("search").webSearch;
	assert.deepEqual(
		Object.keys(section._rules).sort(),
		[
			...Object.values(SECTION_BY_LINE_KIND),
			FORM_COMPONENTS,
			FORM_SETTINGS,
			FORM_TYPES,
			SECTION_COMPARISON,
		].sort(),
	);
	assert.deepEqual(
		Object.keys(entry._rules).sort(),
		[KIND_ENTRY, KIND_RENAME, KIND_VERSION].sort(),
	);
	for (const kind of [KIND_ENTRY, KIND_VERSION]) {
		assert.deepEqual(
			Object.keys(entry._rules[kind]).sort(),
			[GROUP_AHEAD, GROUP_GONE, GROUP_UNDATED].sort(),
		);
	}
	assert.deepEqual(Object.keys(entry._rules[KIND_RENAME]), [GROUP_RENAMED]);
});
