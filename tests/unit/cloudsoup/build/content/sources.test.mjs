// Keep the evidence list in reading order.

import { SUNSET_LABEL } from "../../../../../src/cloudsoup/consts/source-words.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	listComparisonAddresses,
	listEvidenceAddresses,
	buildSourceList,
	renderNamedSource,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../../../../../src/cloudsoup/build/content/sources.mjs";
import { readPageLocales } from "../../../../../src/cloudsoup/build/content/locales.mjs";

readPageLocales();

const DATA_FIELD_ARIA_SERVICE_PATTERN = /data-field-aria="service.guide_name"/;

const DATA_LABEL_SOURCE_CLOUD_SUNSET_PATTERN =
	/data-label="source.cloudSunset" data-label-fill="/;

const ARIA_LABEL_CLOUD_SUNSET_PATTERN =
	/aria-label="Cloud Sunset — Service \(opens a new tab\)"/;

const HREF_HTTPS_DOCS_AWS_PATTERN =
	/href="https:\/\/docs.aws.amazon.com\/example\/latest\/guide\/guide.html"/;

const DATA_FIELD_ARIA_SERVICE_EXPRESSION = /data-field-aria="service.name"/;

const GUIDE = "https://docs.aws.amazon.com/example/latest/guide/guide.html";

const LIMITS = "https://docs.aws.amazon.com/example/latest/guide/limits.html";

const PRICING = "https://docs.aws.amazon.com/example/latest/guide/pricing.html";

it("keeps nested quote evidence in source order without turning empty cells into evidence", () => {
	const evidence = [{ href: GUIDE, additionalQuotes: [{ href: LIMITS }] }];
	assert.deepEqual(listEvidenceAddresses(evidence), [GUIDE, LIMITS]);
	assert.deepEqual(
		listComparisonAddresses({
			rows: [{ cells: [null, { quote: evidence[0] }, {}] }],
		}),
		[GUIDE, LIMITS],
	);
});

it("keeps pricing at its first address and supplies the Cost target only on that row", () => {
	assert.deepEqual(
		buildSourceList(
			[GUIDE, `${PRICING}#details`],
			{ text: PRICING, ref: "service.pricing_page" },
			"cost",
		),
		[
			{ address: GUIDE, costId: null, hrefRef: null },
			{
				address: PRICING,
				costId: "cost",
				hrefRef: "service.pricing_page",
			},
		],
	);
});

it("marks the provenance and destination of a named source", () => {
	const name = { text: "Guide", ref: "service.guide_name" };
	const markup = renderNamedSource(GUIDE, "source.awsPage", {
		name,
	});
	assert.match(markup, DATA_FIELD_ARIA_SERVICE_PATTERN);
	assert.match(markup, HREF_HTTPS_DOCS_AWS_PATTERN);
	assert.match(
		renderSourceNamedByField(GUIDE, name),
		DATA_FIELD_ARIA_SERVICE_PATTERN,
	);
});

it("refuses an unsafe address through a named source link", () => {
	assert.throws(
		() => renderNamedSource(" javascript:alert(1)", "source.awsPage"),
		{ message: "Invalid source address  javascript:alert(1)" },
	);
});

it("supplies the two family words and the service field to a Sunset chip", () => {
	const name = { text: "Service", ref: "service.name" };
	const markup = renderSunsetSource("../cloudsunset/index.html#service", name);
	assert.match(markup, DATA_LABEL_SOURCE_CLOUD_SUNSET_PATTERN);
	assert.match(markup, ARIA_LABEL_CLOUD_SUNSET_PATTERN);
	assert.match(markup, DATA_FIELD_ARIA_SERVICE_EXPRESSION);
});

describe("the ordered source list", () => {
	it("gives each page once, in the order its first address comes, whatever fragments and repeats follow", () => {
		assert.deepEqual(
			buildSourceList(
				[GUIDE, LIMITS, GUIDE, PRICING, LIMITS, GUIDE],
				null,
				null,
			).map(({ address }) => address),
			[GUIDE, LIMITS, PRICING],
		);
	});

	it("counts the same page under two fragments as one page, and gives its normalized address", () => {
		const inLimits = `${LIMITS}#quotas`;
		assert.deepEqual(
			buildSourceList(
				[GUIDE, inLimits, `${LIMITS}#sizes`, LIMITS, PRICING],
				null,
				null,
			).map(({ address }) => address),
			[GUIDE, LIMITS, PRICING],
		);
	});

	it("gives no page for no address, and leaves the list it was given as it was", () => {
		assert.deepEqual(buildSourceList([], null, null), []);
		const addresses = [LIMITS, GUIDE, LIMITS];
		const copy = [...addresses];
		buildSourceList(addresses, null, null);
		assert.deepEqual(addresses, copy);
	});
});

it("the register link keeps its word mark", () => {
	assert.equal(SUNSET_LABEL, "source.cloudSunset");
});
