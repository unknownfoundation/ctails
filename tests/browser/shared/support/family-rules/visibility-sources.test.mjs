// The visibility rules refuse raw addresses and repeated source labels, and accept distinct named sources.
import { it } from "node:test";

import {
	PRODUCT_URL,
	viewport,
	box,
	words,
	fieldKey,
	list,
	buildJudge,
	buildFindingsExpectation,
} from "./fixtures/address-visibility-fixture.mjs";
import { findVisibilityFindings } from "./rules.mjs";

const judge = buildJudge(findVisibilityFindings);
const expectFindings = buildFindingsExpectation(judge);

it("rejects quotation markup and styling, raw addresses, unsafe outbound links and leaked field names", () => {
	const external = {
		href: "https://example.test/guide",
		target: "_blank",
		rel: "noopener",
	};
	const elements = [
		{ selector: "#quotation", quotation: "<blockquote>" },
		{ selector: "#styled", quotation: "::before open-quote" },
		{ selector: "#raw", text: external.href, link: external },
		{
			selector: "#same-tab",
			text: "Guide",
			link: { ...external, target: "" },
		},
		{ selector: "#no-rel", text: "Guide", link: { ...external, rel: "" } },
		{
			selector: "#opener",
			text: "Guide",
			link: { ...external, rel: "opener noopener" },
		},
		{
			selector: "#sibling-product",
			text: "Play",
			link: {
				href: "file:///build/cloudforest/index.html",
				target: "",
				rel: "",
			},
		},
		// The final mend made the family bar's sibling links same-tab only.
		{
			selector: "#site-new-tab",
			text: "Play",
			link: {
				href: "file:///build/cloudforest/index.html",
				siteBar: true,
				target: "_blank",
				rel: "noopener",
			},
		},
		{
			selector: "#site-external",
			text: "Guide",
			link: { ...external, siteBar: true, target: "" },
		},
		{ selector: "#field", text: fieldKey, dataRegion: true },
	];
	expectFindings(
		{ elements },
		elements.map(({ selector }) => ["G6", selector]),
	);
});

it("accepts named safe links, internal same-tab links and exact field keys only in data regions", () => {
	const elements = [
		{
			selector: "#guide",
			text: "The guide",
			link: {
				href: "https://example.test/guide",
				target: "_blank",
				rel: "noreferrer",
			},
		},
		{
			selector: "#internal",
			text: "Storage",
			link: { href: `${PRODUCT_URL}storage/index.html`, target: "", rel: "" },
		},
		// The final mend made links between the four sites in the family bar same-tab.
		{
			selector: "#another-site",
			text: "Cloud Forest",
			link: {
				href: "file:///build/cloudforest/index.html",
				siteBar: true,
				target: "",
				rel: "",
			},
		},
		{
			selector: "#sentence",
			text: "The page_address property",
			dataRegion: true,
		},
		{ selector: "#outside", text: fieldKey, dataRegion: false },
		{ selector: "#emphasis", text: "Ordinary emphasis", quotation: "" },
	];
	expectFindings({ elements }, []);
});

it("allows the exact shortened label of a numbered source and refuses a raw or unrelated URL", () => {
	const href = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
	const link = {
		href,
		target: "_blank",
		rel: "noopener",
		sourceAddresses: [href],
	};
	const elements = [
		{
			selector: "#source",
			text: "docs.aws.amazon.com/…/features.html",
			link,
		},
		{ selector: "#raw", text: href, link },
		{
			selector: "#unrelated",
			text: "docs.aws.amazon.com/…/another.html",
			link,
		},
	];
	expectFindings({ elements }, [
		["G6", "#raw"],
		["G6", "#unrelated"],
	]);
});

it("accepts the exact full address only when marked on the numbered source list", () => {
	const href = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
	const link = {
		href,
		target: "_blank",
		rel: "noopener",
		sourceAddresses: [href],
		fullAddress: true,
	};
	const elements = [
		{ selector: "#full", text: href, link },
		{ selector: "#short", text: "docs.aws.amazon.com/…/features.html", link },
		{
			selector: "#outside",
			text: href,
			link: { ...link, sourceAddresses: null },
		},
		{ selector: "#different", text: `${href}?other=yes`, link },
		{
			selector: "#non-web",
			text: "file:///guide",
			link: { ...link, href: "file:///guide" },
		},
	];
	expectFindings({ elements }, [
		["G6", "#short"],
		["G6", "#outside"],
		["G6", "#different"],
		["G6", "#non-web"],
	]);
});

it("distinguishes two text runs from a parent wrapping the very same run", () => {
	const elements = [
		{ selector: "#parent", ownText: words, text: `${words} ${words}` },
		{ selector: "#child", parent: "#parent", text: words },
		{ selector: "#wrapper", ownText: "", text: words },
		{ selector: "#wrapped", parent: "#wrapper", text: words },
	];
	expectFindings({ elements }, [["G7", "#child"]]);
});

it("catches matching siblings unless the source list really contains enough equal values", () => {
	const ref = "cloudsoup/records.json#answers";
	const first = {
		parent: list,
		selector: "#first",
		text: words,
		listRef: ref,
	};
	const second = { ...first, selector: "#second" };
	const third = { ...first, selector: "#third" };
	expectFindings({ elements: [first, second] }, [["G7", "#second"]]);
	const options = { listValues: new Map([[ref, [words, words]]]) };
	expectFindings({ elements: [first, second] }, [], options);
	expectFindings(
		{ elements: [first, second, third] },
		[["G7", "#third"]],
		options,
	);
	expectFindings(
		{ elements: [first, { ...second, parent: "#elsewhere" }] },
		[],
	);
});

it("accepts equal labels from distinct declared records and still catches a copied or unknown record", () => {
	const ref = "cloudforest/deck/cards.json";
	const first = {
		parent: list,
		selector: "#first",
		text: words,
		listRef: ref,
		recordId: "card-a",
	};
	const second = { ...first, selector: "#second", recordId: "card-b" };
	const options = {
		listValues: new Map([[ref, [{ id: "card-a" }, { id: "card-b" }]]]),
	};
	expectFindings({ elements: [first, second] }, [], options);
	for (const recordId of ["card-a", "missing", undefined]) {
		expectFindings(
			{ elements: [first, { ...second, recordId }] },
			[["G7", "#second"]],
			options,
		);
	}
	expectFindings(
		{ elements: [{ ...first, recordId: undefined }, second] },
		[["G7", "#second"]],
		options,
	);
});

it("accepts repeated punctuation separators between distinct labels", () => {
	const elements = [
		{ selector: "#one", parent: "#nav", text: "·" },
		{ selector: "#two", parent: "#nav", text: "·" },
	];
	expectFindings({ elements }, []);
});

it("accepts equal seat counts only for distinct lanes with named portraits", () => {
	const first = {
		parent: list,
		selector: "#first",
		text: "0 right",
		seatRecord: "seat-1",
	};
	const second = { ...first, selector: "#second", seatRecord: "seat-2" };
	expectFindings({ elements: [first, second] }, []);
	for (const seatRecord of [null, "seat-1"]) {
		expectFindings({ elements: [first, { ...second, seatRecord }] }, [
			["G7", "#second"],
		]);
	}
	expectFindings({ elements: [{ ...first, seatRecord: null }, second] }, [
		["G7", "#second"],
	]);
});

it("accepts a shared source-chip label only for separately named destinations", () => {
	const first = {
		parent: list,
		selector: "#first",
		text: "AWS page",
		namedLink: {
			href: "https://example.test/service",
			name: "AWS page for the service",
		},
	};
	const second = {
		parent: list,
		selector: "#second",
		text: "AWS page",
		namedLink: {
			href: "https://example.test/list",
			name: "AWS page for the retirement list",
		},
	};
	const repeated = { ...second, selector: "#repeated" };
	expectFindings({ elements: [first, second] }, []);
	expectFindings({ elements: [first, second, repeated] }, [
		["G7", "#repeated"],
	]);
	expectFindings(
		{
			elements: [
				first,
				{
					...second,
					namedLink: { ...second.namedLink, name: first.namedLink.name },
				},
			],
		},
		[["G7", "#second"]],
	);
	expectFindings({ elements: [first, { ...second, namedLink: null }] }, [
		["G7", "#second"],
	]);
});

it("applies the same rules when a scroll callback reveals new content", () => {
	const scrollObservations = [
		{
			viewport,
			windows: [],
			textClips: [],
			lists: [],
			rows: [],
			elements: [
				{
					selector: "#revealed",
					text: fieldKey,
					dataRegion: true,
					box: box({ left: 10, top: 10, right: 370, bottom: 50 }),
				},
			],
		},
	];
	expectFindings({ scrollObservations }, [
		["G3", "#revealed"],
		["G6", "#revealed"],
	]);
});
