// The readiness of a registered Cloud Soup state is judged at the width its address asks for.
import assert from "node:assert/strict";
import { it } from "node:test";
import { reachedState } from "./registered.mjs";

import {
	PRODUCT,
	STORAGE,
	painted,
	inDocument,
} from "./fixtures/registered-visibility-fixture.mjs";

const SEARCH = `${STORAGE}?search=s3`;

it("distinguishes a waiting index, a failed index and completed results", () => {
	const states = { "#search.open": painted };
	for (const [loading, signals] of [
		[
			"waiting",
			[
				"#drop[data-part-state=loading] .search-loading[role=status]:not([hidden])",
			],
		],
		[
			"failed",
			[
				"#drop[data-part-state=failed]",
				".page-notice:popover-open [data-notice-retry]",
			],
		],
	]) {
		const address = `${SEARCH}&loading=${loading}`;
		const preview = { ...states };
		for (const signal of signals) preview[signal] = painted;
		assert.equal(reached(address, { states }), false);
		for (const signal of signals)
			assert.equal(
				reached(address, { states: preview, without: [signal] }),
				false,
			);
		assert.equal(
			reached(address, {
				states: preview,
				without: ["#drop[data-part-state=ready]"],
			}),
			true,
		);
	}
});

const DRAWER = `${STORAGE}?dialog=areas`;

const ABOUT = `${STORAGE}?dialog=about`;

const S3 = "cloudsoup/storage/amazon-s3/index.html";

const EFS = "cloudsoup/storage/amazon-efs/index.html";

const S3_NAME = "Amazon Simple Storage Service";

const EFS_NAME = "Amazon Elastic File System";

const SOUP_S3_RESULTS = [
	"storage/amazon-s3",
	"security/amazon-macie",
	"analytics/amazon-athena",
	"analytics/aws-lake-formation",
	"migration/aws-transfer-family",
];

const heading = (id, name) => {
	return {
		id: `${id}--name`,
		textContent: name,
		querySelectorAll: () => [{ textContent: name }],
	};
};

const reached = (
	address,
	{
		phone = true,
		without = [],
		states = {},
		title = "Storage · Cloud Soup",
		ids = {},
		hash = "",
		destinations = SOUP_S3_RESULTS,
	} = {},
) => {
	const elements = {
		"#find": { value: "s3" },
		"#search-status": { textContent: "5 found" },
		"#drop[data-part-state=ready]": {},
		"#results .results > li, #no-cards:not([hidden]) .no-card, #empty:not([hidden])":
			painted,
		...(address === S3 || address === EFS ? { "#bar": { hidden: false } } : {}),
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"storage",
			"Storage",
		),
		...states,
	};
	for (const selector of without) delete elements[selector];
	const links = destinations.map((destination) => ({
		...painted,
		href: `file:///built/cloudsoup/${destination}/index.html`,
	}));
	return inDocument(
		reachedState,
		{
			title,
			elements,
			ids,
			location: { hash, href: `file:///built/${address}` },
			list: { "#results .results > li a.overview-service-link": links },
		},
		{ product: PRODUCT, address, phone },
	);
};

for (const phone of [true, false]) {
	for (const [address, service, name, exchangedName] of [
		[S3, "amazon-s3", S3_NAME, EFS_NAME],
		[EFS, "amazon-efs", EFS_NAME, S3_NAME],
	]) {
		it(`${service} refuses the other Storage heading at the ${phone ? "phone" : "desktop"} width`, () => {
			const title = `${name} · Storage · Cloud Soup`;
			const shown = (text) => ({
				phone,
				title,
				states: {
					"main :is(h1, h2):not(#search-status, #results *)": heading(
						service,
						text,
					),
				},
			});
			assert.equal(
				reached(address, shown(name)),
				true,
				"the correct service heading",
			);
			assert.equal(
				reached(address, shown(exchangedName)),
				false,
				"the exchanged service heading",
			);
		});
	}
}

it("reads the address and phone width passed separately by the browser", () => {
	const elements = {
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"storage",
			"Storage",
		),
	};
	const reachedView = (phone) =>
		inDocument(
			reachedState,
			{ title: "Storage · Cloud Soup", elements },
			"cloudsoup",
			DRAWER,
			phone,
		);
	assert.equal(reachedView(false), true);
	assert.equal(reachedView(true), false);
});

it("requires the reading-order bar on cards and no bar on area pages", () => {
	const shown = {
		title: `${S3_NAME} · Storage · Cloud Soup`,
		states: {
			"main :is(h1, h2):not(#search-status, #results *)": heading(
				"amazon-s3",
				S3_NAME,
			),
		},
	};
	assert.equal(reached(S3, shown), true);
	assert.equal(reached(S3, { ...shown, without: ["#bar"] }), false);
	assert.equal(reached(STORAGE), true);
	assert.equal(
		reached(STORAGE, { states: { "#bar": { hidden: false } } }),
		false,
	);
});

it("requires the phone search layer and a loaded, painted result at both widths", () => {
	const states = {
		"#search.open": { checkVisibility: () => true, closest: () => null },
	};
	const without = [
		"#results .results > li, #no-cards:not([hidden]) .no-card, #empty:not([hidden])",
	];
	assert.equal(reached(SEARCH), false);
	assert.equal(reached(SEARCH, { states }), true);
	assert.equal(reached(SEARCH, { phone: false }), true);
	assert.equal(reached(SEARCH, { states, without }), false);
	assert.equal(
		reached(SEARCH, { states, without: ["#drop[data-part-state=ready]"] }),
		false,
	);
	assert.equal(reached(SEARCH, { states, without: ["#search-status"] }), false);
	assert.equal(
		reached(SEARCH, { states: { ...states, "#find": { value: "efs" } } }),
		false,
	);
});

it("accepts the desktop results heading beside the addressed overview", () => {
	const states = {
		"main :is(h1, h2)": heading("results-storage", "Storage"),
	};
	assert.equal(reached(SEARCH, { phone: false, states }), true);
});

it("requires the phone navigation and its exit to share a modal", () => {
	const states = {
		"#drawer[role=dialog][aria-modal=true] #services[aria-expanded=true]": {},
		"#drawer[role=dialog][aria-modal=true] #side.open": {},
	};
	assert.equal(reached(DRAWER), false);
	assert.equal(reached(DRAWER, { states }), true);
	assert.equal(reached(DRAWER, { phone: false }), true);
	assert.equal(
		reached(DRAWER, {
			states,
			without: ["#drawer[role=dialog][aria-modal=true] #side.open"],
		}),
		false,
	);
	assert.equal(
		reached(DRAWER, {
			states,
			without: [
				"#drawer[role=dialog][aria-modal=true] #services[aria-expanded=true]",
			],
		}),
		false,
	);
});

it("waits for About to turn the static reading into a modal", () => {
	assert.equal(reached(ABOUT, { states: { "#about": { open: true } } }), false);
	assert.equal(reached(ABOUT, { states: { "#about:modal[open]": {} } }), true);
});

it("requires the heading to identify the requested card even when all visible lettering matches", () => {
	const title = `${S3_NAME} · Storage · Cloud Soup`;
	const states = {
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"amazon-efs",
			S3_NAME,
		),
	};
	assert.equal(reached(S3, { title, states }), false);
});

it("refuses the area name in the card’s service lettering", () => {
	const states = {
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"amazon-s3",
			"Storage",
		),
	};
	assert.equal(
		reached(S3, { title: `${S3_NAME} · Storage · Cloud Soup`, states }),
		false,
	);
});

it("refuses an unrelated card in the valid phone search shelf", () => {
	const states = { "#search.open": painted };
	assert.equal(
		reached(SEARCH, {
			states,
			destinations: ["storage/amazon-efs", ...SOUP_S3_RESULTS.slice(1)],
		}),
		false,
	);
});

it("accepts reordered title slots in the interface-word build", () => {
	const title = `Storage ⟦x⟧ Cloud Soup ⟦x⟧ ${S3_NAME}`;
	const states = {
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"amazon-s3",
			S3_NAME,
		),
	};
	assert.equal(reached(S3, { title, states }), true);
});

it("uses the current overview for the home and rejects empty headings", () => {
	assert.equal(reached("cloudsoup/index.html"), true);
	assert.equal(
		reached(STORAGE, {
			states: {
				"main :is(h1, h2):not(#search-status, #results *)": heading(
					"storage",
					"",
				),
			},
		}),
		false,
	);
	assert.equal(
		reached(STORAGE, {
			states: {
				"main :is(h1, h2):not(#search-status, #results *)": heading(
					"storage",
					"Computing",
				),
			},
		}),
		false,
	);
});

it("accepts the readable and decorative forms of the same card lettering", () => {
	const lettered = {
		...heading("amazon-efs", EFS_NAME),
		textContent: EFS_NAME + EFS_NAME,
		querySelectorAll: () => [
			{ textContent: EFS_NAME },
			{ textContent: EFS_NAME },
		],
	};
	assert.equal(
		reached(EFS, {
			title: `${EFS_NAME} · Storage · Cloud Soup`,
			states: {
				"main :is(h1, h2):not(#search-status, #results *)": lettered,
			},
		}),
		true,
	);
});

it("a term fragment must find the named row open at the requested address", () => {
	const address = "cloudsoup/terms/index.html#term-nfs";
	const states = {
		"main :is(h1, h2):not(#search-status, #results *)": heading(
			"terms",
			"The terms",
		),
	};
	const observed = {
		states,
		title: "The terms · Cloud Soup",
		hash: "#term-nfs",
	};
	const ids = { "term-nfs": { querySelector: () => true } };
	assert.equal(reached(address, { ...observed, ids }), true);
	assert.equal(
		reached(address, { ...observed, ids, hash: "#term-cidr-block" }),
		false,
	);
	assert.equal(reached(address, observed), false);
	assert.equal(
		reached(address, {
			...observed,
			ids: { "term-nfs": { querySelector: () => false } },
		}),
		false,
	);
	assert.equal(
		reached(`${STORAGE}#ov-one`, {
			hash: "#ov-one",
			ids: { "ov-one": { querySelector: () => null } },
		}),
		true,
	);
});
