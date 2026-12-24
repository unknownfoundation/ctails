// Rank the pages behind a title source and keep the evidence list in reading order.

import { SUNSET_LABEL } from "../../../../../src/cloudsoup/consts/source-words.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	findMainAddress as mainAddress,
	listComparisonAddresses,
	listEvidenceAddresses,
	listSourcePagesInOrder as pagesInOrder,
	buildSourceList,
	renderNamedSource,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../../../../../src/cloudsoup/build/content/sources.mjs";

const DATA_FIELD_ARIA_SERVICE_PATTERN = /data-field-aria="service.guide_name"/;
const DATA_LABEL_SOURCE_CLOUD_SUNSET_PATTERN =
	/data-label="source.cloudSunset" data-label-fill="/;
const ARIA_LABEL_CLOUD_SUNSET_PATTERN =
	/aria-label="Cloud Sunset — Service \(opens a new tab\)"/;
const DATA_LINK_ADDRESS_FIELD_PATTERN =
	/data-link-address-field="service.guide_url"/;
const HREF_HTTPS_DOCS_AWS_PATTERN =
	/href="https:\/\/docs.aws.amazon.com\/example\/latest\/guide\/guide.html"/;
const DATA_FIELD_ARIA_SERVICE_EXPRESSION = /data-field-aria="service.name"/;

const GUIDE = "https://docs.aws.amazon.com/example/latest/guide/guide.html";
const LIMITS = "https://docs.aws.amazon.com/example/latest/guide/limits.html";
const PRICING = "https://docs.aws.amazon.com/example/latest/guide/pricing.html";

describe("mainAddress", () => {
	it("gives the address of the page most of the section's facts stand on, though another page comes first", () => {
		assert.equal(mainAddress([LIMITS, GUIDE, GUIDE, GUIDE, PRICING]), GUIDE);
	});

	it("counts the same page under two fragments as one page, and gives the first address recorded for it", () => {
		const inLimits = `${LIMITS}#quotas`;
		assert.equal(
			mainAddress([GUIDE, inLimits, `${LIMITS}#sizes`, LIMITS]),
			inLimits,
		);
	});

	it("gives the page that comes first in the data when two pages hold as many facts", () => {
		assert.equal(mainAddress([PRICING, LIMITS, LIMITS, PRICING]), PRICING);
		assert.equal(mainAddress([LIMITS, PRICING, PRICING, LIMITS]), LIMITS);
	});

	it("gives the only address of a section that stands on one page", () => {
		assert.equal(mainAddress([GUIDE]), GUIDE);
	});

	it("gives no address where the section records none, so its heading carries no mark", () => {
		assert.equal(mainAddress([]), null);
	});

	it("leaves the list it was given as it was", () => {
		const addresses = [LIMITS, GUIDE, GUIDE];
		const copy = [...addresses];
		mainAddress(addresses);
		assert.deepEqual(addresses, copy);
	});
});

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
				address: `${PRICING}#details`,
				costId: "cost",
				hrefRef: "service.pricing_page",
			},
		],
	);
});

it("marks both the provenance of a named source and the field supplying its href", () => {
	const name = { text: "Guide", ref: "service.guide_name" };
	const markup = renderNamedSource(GUIDE, "source.awsPage", {
		name,
		hrefRef: "service.guide_url",
	});
	assert.match(markup, DATA_LINK_ADDRESS_FIELD_PATTERN);
	assert.match(markup, DATA_FIELD_ARIA_SERVICE_PATTERN);
	assert.match(markup, HREF_HTTPS_DOCS_AWS_PATTERN);
	assert.match(
		renderSourceNamedByField(GUIDE, name),
		DATA_FIELD_ARIA_SERVICE_PATTERN,
	);
});

it("supplies the two family words and the service field to a Sunset chip", () => {
	const name = { text: "Service", ref: "service.name" };
	const markup = renderSunsetSource("../cloudsunset/index.html#service", name);
	assert.match(markup, DATA_LABEL_SOURCE_CLOUD_SUNSET_PATTERN);
	assert.match(markup, ARIA_LABEL_CLOUD_SUNSET_PATTERN);
	assert.match(markup, DATA_FIELD_ARIA_SERVICE_EXPRESSION);
});

describe("pagesInOrder", () => {
	it("gives each page once, in the order its first address comes, whatever fragments and repeats follow", () => {
		assert.deepEqual(
			pagesInOrder([GUIDE, LIMITS, GUIDE, PRICING, LIMITS, GUIDE]),
			[GUIDE, LIMITS, PRICING],
		);
	});

	it("counts the same page under two fragments as one page, and gives the first address recorded for it", () => {
		const inLimits = `${LIMITS}#quotas`;
		assert.deepEqual(
			pagesInOrder([GUIDE, inLimits, `${LIMITS}#sizes`, LIMITS, PRICING]),
			[GUIDE, inLimits, PRICING],
		);
	});

	it("gives no page for no address, and leaves the list it was given as it was", () => {
		assert.deepEqual(pagesInOrder([]), []);
		const addresses = [LIMITS, GUIDE, LIMITS];
		const copy = [...addresses];
		pagesInOrder(addresses);
		assert.deepEqual(addresses, copy);
	});
});

it("the register link keeps its word mark", () => {
	assert.equal(SUNSET_LABEL, "source.cloudSunset");
});
