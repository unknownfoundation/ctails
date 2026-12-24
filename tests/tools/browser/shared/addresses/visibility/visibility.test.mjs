// Recorded browser observations let the default suite plant each fault without Chrome.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	findVisibilityFindings,
	formatVisibilityFinding,
} from "../../../../../browser/shared/addresses/visibility/rules.mjs";

const WIDTH = 360;
const HEIGHT = 740;
const PRODUCT_URL = "file:///build/cloudsoup/";
const viewport = { width: WIDTH, height: HEIGHT, scrollWidth: WIDTH };
const box = (left, top, right, bottom) => ({ left, top, right, bottom });
const controlBox = box(10, 10, 110, 50);
const center = { x: 60, y: 30, hit: "#answer", reaches: true };
const corner = { x: 11, y: 11, hit: "#answer", reaches: true };
const words = "An answer with all its words";
const fieldKey = "page_address";
const list = "#answers";
const row = "#tools";

function judge(
	observations,
	{ fieldNames = new Set([fieldKey]), listValues = new Map() } = {},
) {
	return findVisibilityFindings(
		{
			viewport,
			elements: [],
			presses: [],
			focus: [],
			windows: [],
			textClips: [],
			lists: [],
			rows: [],
			...observations,
		},
		{ productUrl: PRODUCT_URL, fieldNames, listValues },
	);
}

function expectFindings(observations, expected, options) {
	assert.deepEqual(
		judge(observations, options).map(({ rule, selector }) => [rule, selector]),
		expected,
	);
}

describe("Registered state visibility", () => {
	it("G1 rejects a centre or corner intercepted by Confirm and a sampled point outside the viewport", () => {
		for (const point of [center, corner, { ...corner, x: -1 }]) {
			const presses = [
				{
					selector: "#answer",
					phase: "scrolled",
					box: controlBox,
					points: [
						{ ...point, hit: point.x < 0 ? null : "#confirm", reaches: false },
					],
				},
			];
			expectFindings({ presses }, [["G1", "#answer"]]);
		}
	});

	it("G1 accepts five points that reach the control or a descendant", () => {
		const otherCorners = [
			{ ...corner, x: 109 },
			{ ...corner, y: 49 },
			{ ...corner, x: 109, y: 49 },
		];
		const presses = [
			{
				selector: "#answer",
				phase: "initial",
				box: controlBox,
				points: [{ ...center, hit: "#answer > span" }, corner, ...otherCorners],
			},
		];
		expectFindings({ presses }, []);
	});

	it("G2 rejects a cut-off heading, a trapped Start action and a pinned action found only after scroll", () => {
		const windowBox = box(0, 100, WIDTH, 680);
		const clipped = { box: box(10, 660, 110, 710), bounds: windowBox };
		const fits = { box: controlBox, bounds: box(0, 0, WIDTH, HEIGHT) };
		const windows = [
			{
				selector: "#setup",
				targets: [
					{
						selector: "#title",
						kind: "heading",
						initial: clipped,
						scrolled: clipped,
					},
					{
						selector: "#start",
						kind: "action",
						initial: clipped,
						scrolled: null,
					},
					{
						selector: "#confirm",
						kind: "pinned action",
						initial: clipped,
						scrolled: fits,
					},
				],
			},
		];
		expectFindings({ windows }, [
			["G2", "#title"],
			["G2", "#start"],
			["G2", "#confirm"],
		]);
	});

	it("G2 accepts a heading the window scroller reveals and a pinned action already in view", () => {
		const fits = { box: controlBox, bounds: box(0, 0, WIDTH, HEIGHT) };
		const above = { box: box(10, -10, 110, 30), bounds: fits.bounds };
		const windows = [
			{
				selector: "#setup",
				targets: [
					{
						selector: "#title",
						kind: "heading",
						initial: above,
						scrolled: fits,
					},
					{
						selector: "#start",
						kind: "pinned action",
						initial: fits,
						scrolled: null,
					},
				],
			},
		];
		expectFindings({ windows }, []);
	});

	it("G2 diagnoses an open window with no painted heading", () => {
		expectFindings({ windows: [{ selector: "#setup", targets: [] }] }, [
			["G2", "#setup"],
		]);
	});

	it("G3 rejects both edge spills and sideways document scroll", () => {
		const elements = [
			{ selector: "#left", box: box(-2, 0, 55, 40) },
			{ selector: "#filters", box: box(10, 10, 362, 50) },
		];
		expectFindings({ viewport: { ...viewport, scrollWidth: 362 }, elements }, [
			["G3", "html"],
			["G3", "#left"],
			["G3", "#filters"],
		]);
	});

	it("G3 accepts a pixel of rounding and decorative overflow marked by the page", () => {
		const elements = [
			{ selector: "#filter", box: box(-1, 10, 361, 50) },
			{ selector: "#cloud", box: box(-20, 10, 400, 50), decorative: true },
		];
		expectFindings(
			{ viewport: { ...viewport, scrollWidth: 361 }, elements },
			[],
		);
	});

	it("G4 rejects focus covered by a fixed or sticky bar, even at a corner", () => {
		for (const position of ["fixed", "sticky"]) {
			const focus = [
				{
					selector: "#search",
					box: controlBox,
					points: [
						center,
						{
							...corner,
							hit: "#bar > span",
							cover: { selector: "#bar", position, box: controlBox },
						},
					],
				},
			];
			expectFindings({ focus }, [["G4", "#search"]]);
		}
	});

	it("G4 accepts focus without a fixed or sticky cover", () => {
		const focus = [
			{
				selector: "#search",
				box: controlBox,
				points: [center, { ...corner, hit: "#sibling" }],
			},
		];
		expectFindings({ focus }, []);
	});

	it("G5 rejects text clipped by its own box or an ancestor on either axis", () => {
		for (const [clipper, bounds] of [
			["#label", box(10, 10, 70, 50)],
			["#panel", box(10, 10, 110, 35)],
		]) {
			const textClips = [
				{ selector: "#label", clipper, text: words, box: controlBox, bounds },
			];
			expectFindings({ textClips }, [["G5", "#label"]]);
		}
	});

	it("G5 requires a full accessible name on an intentional single-line ellipsis", () => {
		const clip = {
			selector: "#label",
			clipper: "#label",
			text: words,
			box: controlBox,
			bounds: box(10, 10, 70, 50),
			truncation: { fullText: words, name: "Partial name", singleLine: true },
		};
		expectFindings({ textClips: [clip] }, [["G5", "#label"]]);
		expectFindings(
			{
				textClips: [
					{ ...clip, truncation: { ...clip.truncation, name: words } },
				],
			},
			[],
		);
		expectFindings(
			{
				textClips: [
					{
						...clip,
						truncation: { fullText: words, name: words, singleLine: false },
					},
				],
			},
			[["G5", "#label"]],
		);
		expectFindings(
			{
				textClips: [
					{
						...clip,
						bounds: box(10, 10, 70, 30),
						truncation: { fullText: words, name: words, singleLine: true },
					},
				],
			},
			[["G5", "#label"]],
		);
		expectFindings(
			{ textClips: [{ ...clip, bounds: box(10, 10, 109, 50) }] },
			[],
		);
	});

	it("G9 rejects a control and a line of text that a scroll box inside the page cuts, partly, wholly or at its top", () => {
		const scrollBox = box(0, 100, WIDTH, 650);
		const cut = (selector, kind, at) => ({
			selector,
			kind,
			clipper: "#card",
			inWindow: false,
			box: at,
			bounds: scrollBox,
		});
		const scrollCuts = [
			cut("#second", "control", box(10, 600, 110, 700)),
			cut("#third", "control", box(10, 700, 110, 760)),
			cut("#above", "control", box(10, 40, 110, 140)),
			{ ...cut("#line", "text", box(10, 640, 200, 660)), text: words },
		];
		expectFindings({ scrollCuts }, [
			["G9", "#second"],
			["G9", "#third"],
			["G9", "#above"],
			["G9", "#line"],
		]);
	});

	it("G9 accepts content whole in its scroll box, a pixel of rounding, a cut along the sideways axis, a window and a panel pinned to the view", () => {
		const scrollBox = box(0, 100, WIDTH, 650);
		const cut = (selector, at, more = {}) => ({
			selector,
			kind: "control",
			clipper: "#card",
			inWindow: false,
			pinned: false,
			box: at,
			bounds: scrollBox,
			...more,
		});
		const scrollCuts = [
			cut("#whole", box(10, 120, 110, 160)),
			cut("#rounding", box(10, 100, 110, 651)),
			cut("#sideways", box(10, 120, 400, 160)),
			cut("#in-window", box(10, 600, 110, 700), { inWindow: true }),
			cut("#in-pinned-panel", box(10, 600, 110, 700), { pinned: true }),
		];
		expectFindings({ scrollCuts }, []);
	});

	it("G9 judges what a scroll callback reveals as it judges the first view", () => {
		const scrollObservations = [
			{
				viewport,
				windows: [],
				elements: [],
				textClips: [],
				lists: [],
				rows: [],
				scrollCuts: [
					{
						selector: "#revealed",
						kind: "control",
						clipper: "#card",
						inWindow: false,
						box: box(10, 600, 110, 700),
						bounds: box(0, 100, WIDTH, 650),
					},
				],
			},
		];
		expectFindings({ scrollObservations }, [["G9", "#revealed"]]);
	});

	it("G6 rejects quotation markup and styling, raw addresses, unsafe outbound links and leaked field names", () => {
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

	it("G6 accepts named safe links, internal same-tab links and exact field keys only in data regions", () => {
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
				link: { href: PRODUCT_URL + "storage/index.html", target: "", rel: "" },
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

	it("R1 allows the exact shortened label of a numbered source and refuses a raw or unrelated URL", () => {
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

	it("SP.05 accepts the exact full address only when marked on the numbered source list", () => {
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
			{ selector: "#different", text: href + "?other=yes", link },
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

	it("G7 distinguishes two text runs from a parent wrapping the very same run", () => {
		const elements = [
			{ selector: "#parent", ownText: words, text: words + " " + words },
			{ selector: "#child", parent: "#parent", text: words },
			{ selector: "#wrapper", ownText: "", text: words },
			{ selector: "#wrapped", parent: "#wrapper", text: words },
		];
		expectFindings({ elements }, [["G7", "#child"]]);
	});

	it("G7 catches matching siblings unless the source list really contains enough equal values", () => {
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

	it("G7 accepts equal labels from distinct declared records and still catches a copied or unknown record", () => {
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

	it("G7 accepts repeated punctuation separators between distinct labels", () => {
		const elements = [
			{ selector: "#one", parent: "#nav", text: "·" },
			{ selector: "#two", parent: "#nav", text: "·" },
		];
		expectFindings({ elements }, []);
	});

	it("G7 accepts equal seat counts only for distinct lanes with named portraits", () => {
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

	it("G7 accepts a shared source-chip label only for separately named destinations", () => {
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
						box: box(10, 10, 370, 50),
					},
				],
			},
		];
		expectFindings({ scrollObservations }, [
			["G3", "#revealed"],
			["G6", "#revealed"],
		]);
	});

	it("G8 rejects uneven gaps in a list or control row and unequal heights on that row", () => {
		const lists = [
			{
				selector: list,
				children: [
					{ selector: "#a", box: box(0, 0, 200, 40) },
					{ selector: "#b", box: box(0, 48, 200, 88) },
					{ selector: "#c", box: box(0, 100, 200, 140) },
				],
			},
		];
		const rows = [
			{
				selector: row,
				children: [
					{ selector: "#left", box: box(0, 0, 40, 40) },
					{ selector: "#mid", box: box(48, 0, 88, 44) },
					{ selector: "#right", box: box(100, 0, 140, 40) },
				],
			},
		];
		expectFindings({ lists, rows }, [
			["G8", list],
			["G8", row],
			["G8", row],
		]);
	});

	it("G8 accepts height and gap differences of one pixel, including a separate wrapped row", () => {
		const rows = [
			{
				selector: row,
				children: [
					{ selector: "#left", box: box(0, 0, 40, 40) },
					{ selector: "#mid", box: box(48, 0, 88, 41) },
					{ selector: "#right", box: box(97, 0, 137, 40) },
					{ selector: "#below", box: box(0, 60, 40, 112) },
				],
			},
		];
		expectFindings({ rows }, []);
	});

	it("G3 ignores a closed inert panel lying wholly beside the viewport but not an inert one that shows or a live one", () => {
		const closed = {
			selector: "#side",
			box: box(-336, 0, -24, 44),
			inert: true,
		};
		const elements = [
			closed,
			{ selector: "#shows", box: box(-50, 0, 200, 44), inert: true },
			{ selector: "#not-marked", box: box(-336, 60, -24, 104), inert: false },
		];
		expectFindings({ elements }, [
			["G3", "#shows"],
			["G3", "#not-marked"],
		]);
	});

	it("G3 measures an element only where its non-scrolling clipping ancestor lets it show", () => {
		const wide = box(191, 468, 451, 612);
		const elements = [
			{ selector: "#cropped-art", box: wide, clipX: { left: 0, right: WIDTH } },
			{
				selector: "#clipped-away",
				box: wide,
				clipX: { left: 500, right: 800 },
			},
			{
				selector: "#clipper-spills",
				box: wide,
				clipX: { left: 0, right: 451 },
			},
			{ selector: "#unclipped", box: wide, clipX: null },
		];
		expectFindings({ elements }, [
			["G3", "#clipper-spills"],
			["G3", "#unclipped"],
		]);
	});

	it("G5 ignores text with no visible part, such as a label kept for a screen reader, and still finds a cut word", () => {
		const hidden = {
			selector: "#label-word",
			clipper: "#label-word",
			text: "Cloud",
			box: box(-2812, 14, -2771, 34),
			bounds: box(68, 16, 110, 36),
			hidden: true,
		};
		const cut = {
			...hidden,
			selector: "#cut-word",
			hidden: false,
			box: box(50, 14, 120, 34),
		};
		expectFindings({ textClips: [hidden, cut] }, [["G5", "#cut-word"]]);
	});

	it("G1 does not press a control kept off screen, wholly clipped away, or larger than the view; it finds the rest", () => {
		const missed = { x: 80, y: -34, hit: null, reaches: false };
		const press = (selector, over) => ({
			selector,
			phase: "scrolled",
			box: box(16, -54, 193, -14),
			points: [missed],
			...over,
		});
		const presses = [
			press("#skip-above"),
			press("#skip-clipped", {
				phase: "initial",
				box: controlBox,
				points: [{ ...center, reaches: false, hit: "#bar" }],
				clipping: { clipPath: "inset(50%)", clip: "auto" },
			}),
			press("#oversize", {
				box: box(0, -100, 360, 900),
				points: [{ x: 5, y: -99, hit: null, reaches: false }],
			}),
			press("#half-above", {
				box: box(16, -10, 193, 30),
				points: [{ x: 20, y: -9, hit: null, reaches: false }],
			}),
			press("#covered", {
				phase: "initial",
				box: controlBox,
				points: [{ ...center, reaches: false, hit: "#bar" }],
				clipping: { clipPath: "none", clip: "auto" },
			}),
		];
		expectFindings({ presses }, [
			["G1", "#half-above"],
			["G1", "#covered"],
		]);
	});

	it("G1 treats a hit on the control a label stands for as reaching, and still finds a label covered by another element", () => {
		const label = (selector, point) => ({
			selector,
			phase: "initial",
			box: controlBox,
			points: [point],
		});
		const presses = [
			label("#label-of-slider", {
				...center,
				reaches: false,
				hit: "#when",
				stands: true,
			}),
			label("#label-covered", {
				...center,
				reaches: false,
				hit: "#bar",
				stands: false,
			}),
		];
		expectFindings({ presses }, [["G1", "#label-covered"]]);
	});

	it("G1 forgives a corner beside a rotated card and a card of one hand covered by its neighbour, not a foreign cover", () => {
		const card = (selector, point) => ({
			selector,
			phase: "initial",
			box: controlBox,
			points: [center, point],
		});
		const presses = [
			card("#rotated-corner", {
				...corner,
				reaches: false,
				hit: "#hand > li",
				outside: true,
				sibling: true,
			}),
			card("#fanned-card", {
				...corner,
				reaches: false,
				hit: "#hand > li:nth-of-type(2) > button",
				outside: false,
				sibling: true,
			}),
			card("#confirm-over-card", {
				...corner,
				reaches: false,
				hit: "#confirm",
				outside: false,
				sibling: false,
			}),
		];
		expectFindings({ presses }, [["G1", "#confirm-over-card"]]);
	});

	it("G1 passes a control a pinned bar covers at the landing position when the scroll below the bar leaves it uncovered, whole or in part", () => {
		const tabs = {
			selector: "#tabs",
			position: "sticky",
			box: box(0, 0, WIDTH, 52),
		};
		const behind = {
			x: 60,
			y: 10,
			hit: "#tabs > a",
			reaches: false,
			cover: tabs,
		};
		const clear = { x: 60, y: 70, hit: "#tucked", reaches: true };
		const presses = [
			// wholly behind the bar at the landing, uncovered once scrolled below it
			{
				selector: "#tucked",
				phase: "initial",
				box: box(16, -8, 150, 28),
				points: [behind, { ...behind, x: 20, y: 4 }],
			},
			{
				selector: "#tucked",
				phase: "cleared",
				box: box(16, 52, 150, 88),
				points: [clear],
			},
			// half behind the bar at the landing, uncovered once scrolled below it
			{
				selector: "#half",
				phase: "initial",
				box: box(16, 30, 150, 66),
				points: [
					{ ...behind, y: 40 },
					{ x: 60, y: 60, hit: "#half", reaches: true },
				],
			},
			{
				selector: "#half",
				phase: "cleared",
				box: box(16, 52, 150, 88),
				points: [{ ...clear, hit: "#half" }],
			},
		];
		expectFindings({ presses }, []);
	});

	it("G1 refuses a control a pinned bar covers at every scroll position, or covers where nothing shows a scroll uncovers it", () => {
		const tabs = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, 52),
		};
		const covered = {
			x: 60,
			y: 30,
			hit: "#tabs > a",
			reaches: false,
			cover: tabs,
		};
		const presses = [
			// fixed under the bar: the scroll below the bar cannot move it out from under
			{
				selector: "#stuck",
				phase: "initial",
				box: box(16, 10, 150, 46),
				points: [covered],
			},
			{
				selector: "#stuck",
				phase: "cleared",
				box: box(16, 10, 150, 46),
				points: [covered],
			},
			// covered by the bar at the landing and not measured after a scroll: nothing shows it can be uncovered
			{
				selector: "#never-cleared",
				phase: "initial",
				box: box(16, -8, 150, 28),
				points: [covered],
			},
			{
				selector: "#after-scroll",
				phase: "scrolled",
				box: box(16, -8, 150, 28),
				points: [covered],
			},
			// the scroll below the bar is judged like any other position
			{
				selector: "#cleared-under-bar",
				phase: "cleared",
				box: box(16, 10, 150, 46),
				points: [covered],
			},
		];
		expectFindings({ presses }, [
			["G1", "#stuck"],
			["G1", "#never-cleared"],
			["G1", "#after-scroll"],
			["G1", "#cleared-under-bar"],
		]);
	});

	it("G1 refuses a control a plain element covers beside the bar, though the scroll below the bar leaves it uncovered", () => {
		const tabs = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, 52),
		};
		const presses = [
			{
				selector: "#under-both",
				phase: "initial",
				box: box(16, 30, 150, 66),
				points: [
					{ x: 60, y: 40, hit: "#tabs > a", reaches: false, cover: tabs },
					{ x: 60, y: 60, hit: "#ad", reaches: false },
				],
			},
			{
				selector: "#under-both",
				phase: "cleared",
				box: box(16, 52, 150, 88),
				points: [{ x: 60, y: 70, hit: "#under-both", reaches: true }],
			},
		];
		expectFindings({ presses }, [["G1", "#under-both"]]);
	});

	it("G1 refuses a control the bar covers when only another control was uncovered by a scroll", () => {
		const tabs = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, 52),
		};
		const presses = [
			{
				selector: "#covered-alone",
				phase: "initial",
				box: box(16, -8, 150, 28),
				points: [
					{ x: 60, y: 10, hit: "#tabs > a", reaches: false, cover: tabs },
				],
			},
			{
				selector: "#uncovered-neighbour",
				phase: "cleared",
				box: box(16, 52, 150, 88),
				points: [{ x: 60, y: 70, hit: "#uncovered-neighbour", reaches: true }],
			},
		];
		expectFindings({ presses }, [["G1", "#covered-alone"]]);
	});

	it("G1 refuses a control the strip below the bar is too short to hold, and names the load position as the finding", () => {
		const tabs = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, 700),
		};
		const presses = [
			{
				selector: "#too-tall-for-the-strip",
				phase: "initial",
				box: box(16, 10, 150, 90),
				points: [
					{ x: 60, y: 50, hit: "#tabs > a", reaches: false, cover: tabs },
				],
			},
			{
				selector: "#too-tall-for-the-strip",
				phase: "cleared",
				box: box(16, 700, 150, 780),
				points: [{ x: 60, y: 740, hit: null, reaches: false }],
			},
		];
		assert.deepEqual(
			judge({ presses }).map(({ rule, selector, detail }) => [
				rule,
				selector,
				detail.phase,
			]),
			[["G1", "#too-tall-for-the-strip", "initial"]],
		);
	});

	it("G1 passes a control the centre of the view leaves under a tall bar when the strip the bar leaves free uncovers it", () => {
		const tallBar = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, 700),
		};
		const presses = [
			{
				selector: "#in-the-strip",
				phase: "scrolled",
				box: box(16, 346, 150, 370),
				points: [
					{ x: 60, y: 358, hit: "#tabs > a", reaches: false, cover: tallBar },
				],
			},
			{
				selector: "#in-the-strip",
				phase: "cleared",
				box: box(16, 700, 150, 724),
				points: [{ x: 60, y: 712, hit: "#in-the-strip", reaches: true }],
			},
		];
		expectFindings({ presses }, []);
	});

	it("G1 refuses a control the centre of the view leaves under a bar that leaves no strip free", () => {
		const wholeView = {
			selector: "#tabs",
			position: "fixed",
			box: box(0, 0, WIDTH, HEIGHT),
		};
		const presses = [
			{
				selector: "#no-strip",
				phase: "scrolled",
				box: box(16, 358, 150, 382),
				points: [
					{ x: 60, y: 370, hit: "#tabs > a", reaches: false, cover: wholeView },
				],
			},
			{
				selector: "#no-strip",
				phase: "cleared",
				box: box(16, 740, 150, 764),
				points: [{ x: 60, y: 752, hit: null, reaches: false }],
			},
		];
		expectFindings({ presses }, [["G1", "#no-strip"]]);
	});

	it("G1 still finds at load a control a bar covers in part, one a bar of another box covers, and one a plain element covers", () => {
		const bar = {
			selector: "#tabs",
			position: "sticky",
			box: box(0, 0, WIDTH, 20),
		};
		const press = (selector, points) => ({
			selector,
			phase: "initial",
			box: box(16, -8, 150, 28),
			points,
		});
		const presses = [
			press("#half-behind-bar", [
				{ x: 60, y: 10, hit: "#tabs > a", reaches: false, cover: bar },
				{ x: 60, y: 24, hit: "#half-behind-bar", reaches: true },
			]),
			press("#taller-than-bar", [
				{ x: 60, y: 10, hit: "#tabs > a", reaches: false, cover: bar },
				{ x: 60, y: 24, hit: "#ad", reaches: false },
			]),
			press("#under-an-element", [
				{ x: 60, y: 10, hit: "#ad", reaches: false },
			]),
		];
		expectFindings({ presses }, [
			["G1", "#half-behind-bar"],
			["G1", "#taller-than-bar"],
			["G1", "#under-an-element"],
		]);
	});

	it("G1 sees an empty clip rectangle as clipped away and a clip leaving a visible area as shown", () => {
		const covered = { ...center, reaches: false, hit: "#bar" };
		const press = (selector, clipping) => ({
			selector,
			phase: "initial",
			box: controlBox,
			points: [covered],
			clipping,
		});
		const presses = [
			press("#rect-empty", {
				clipPath: "none",
				clip: "rect(0px, 0px, 0px, 0px)",
			}),
			press("#inset-sides", { clipPath: "inset(0px 50px)", clip: "auto" }),
			press("#inset-some", { clipPath: "inset(10%)", clip: "auto" }),
			press("#inset-all", { clipPath: "inset(50% 50% 50% 50%)", clip: "auto" }),
		];
		expectFindings({ presses }, [["G1", "#inset-some"]]);
	});

	it("G2 leaves a window that flows with the page to the page scroll and still checks a pinned window", () => {
		const off = {
			box: box(10, 12000, 110, 12040),
			bounds: box(0, 12000, WIDTH, HEIGHT),
		};
		const target = {
			selector: "#about-title",
			kind: "heading",
			initial: off,
			scrolled: null,
		};
		expectFindings(
			{ windows: [{ selector: "#flowing", flowing: true, targets: [target] }] },
			[],
		);
		expectFindings(
			{ windows: [{ selector: "#pinned", flowing: false, targets: [target] }] },
			[["G2", "#about-title"]],
		);
	});

	it("G6 passes interface words and a plain word inside a phrase, and finds a key shown as a label", () => {
		const names = new Set(["page_address", "right", "guide", "quoted_text"]);
		const elements = [
			{
				selector: "#interface-word",
				text: "guide",
				dataRegion: true,
				labelled: true,
			},
			{
				selector: "#phrase",
				text: "2 right",
				ownText: "right",
				dataRegion: true,
				labelled: false,
			},
			{
				selector: "#leaked-label",
				text: "quoted_text (required)",
				ownText: "quoted_text",
				dataRegion: true,
				labelled: false,
			},
			{
				selector: "#leaked-name",
				text: "page_address",
				dataRegion: true,
				labelled: false,
			},
			{
				selector: "#bare-word",
				text: "right",
				dataRegion: true,
				labelled: false,
			},
		];
		expectFindings(
			{ elements },
			[
				["G6", "#leaked-label"],
				["G6", "#leaked-name"],
				["G6", "#bare-word"],
			],
			{ fieldNames: names },
		);
	});

	it("G7 accepts equal values in the cells of one row, each read under its own heading, and still finds equal lines", () => {
		const cell = (selector) => ({
			selector,
			parent: "#row",
			text: "none",
			cell: true,
		});
		expectFindings({ elements: [cell("#duration"), cell("#size")] }, []);
		const line = (selector) => ({
			selector,
			parent: "#region",
			text: "none",
			cell: false,
		});
		expectFindings({ elements: [line("#first"), line("#second")] }, [
			["G7", "#second"],
		]);
	});

	it("G8 leaves running links, a caption, rotated cards and an item out of the flow, and still finds a row of unequal controls", () => {
		const rows = [
			{
				selector: "#foot-row",
				children: [
					{ selector: "#words", box: box(0, 0, 100, 20) },
					{ selector: "#maker", box: box(124, 0, 224, 20) },
					{ selector: "#about", box: box(248, 0, 348, 20) },
					{ selector: "#version", box: box(560, 0, 600, 20), outOfFlow: true },
				],
			},
			{
				selector: "#fan",
				children: [
					{
						selector: "#card-one",
						box: box(0, 0, 100, 150),
						transformed: true,
					},
					{
						selector: "#card-two",
						box: box(30, 0, 130, 150),
						transformed: true,
					},
					{
						selector: "#card-three",
						box: box(95, 0, 195, 150),
						transformed: true,
					},
				],
			},
			{
				selector: "#running-text",
				children: [
					{ selector: "#link-one", box: box(0, 0, 100, 20), inline: true },
					{ selector: "#link-two", box: box(0, 24, 40, 68), inline: true },
				],
			},
			{
				selector: "#finder",
				children: [
					{ selector: "#label", box: box(0, 10, 40, 34), caption: true },
					{ selector: "#field", box: box(48, 0, 200, 44) },
					{ selector: "#go", box: box(208, 0, 250, 44) },
				],
			},
			{
				selector: "#uneven",
				children: [
					{ selector: "#tall", box: box(0, 0, 40, 44) },
					{ selector: "#short", box: box(48, 0, 88, 36) },
				],
			},
		];
		expectFindings({ rows }, [["G8", "#uneven"]]);
	});

	it("G8 accepts a trailing group pushed to the end of its container and still finds unequal gaps before it", () => {
		const item = (selector, left, right) => ({
			selector,
			box: box(left, 0, right, 52),
		});
		const bounds = box(0, 0, 1440, 52);
		const pushed = {
			selector: "#bar",
			bounds,
			children: [
				item("#a", 0, 100),
				item("#b", 104, 204),
				item("#c", 208, 308),
				item("#end", 1200, 1440),
			],
		};
		const uneven = {
			selector: "#uneven-bar",
			bounds,
			children: [
				item("#a", 0, 100),
				item("#b", 108, 208),
				item("#c", 220, 320),
				item("#end", 1200, 1440),
			],
		};
		const stranded = {
			selector: "#stranded-bar",
			bounds,
			children: [
				item("#a", 0, 100),
				item("#b", 104, 204),
				item("#c", 208, 308),
				item("#mid", 800, 900),
			],
		};
		expectFindings({ lists: [pushed, uneven, stranded] }, [
			["G8", "#uneven-bar"],
			["G8", "#stranded-bar"],
		]);
	});

	it("identifies the product, address, viewport, rule, selector and covering element in a finding", () => {
		const [finding] = judge({
			presses: [
				{
					selector: "#answer",
					phase: "initial",
					box: controlBox,
					points: [{ ...center, reaches: false, hit: "#confirm" }],
				},
			],
		});
		const line = formatVisibilityFinding(
			{
				product: "cloudsoup",
				address: "cloudsoup/index.html?case=answer",
				width: WIDTH,
				height: HEIGHT,
			},
			finding,
		);
		for (const part of [
			"cloudsoup",
			"cloudsoup/index.html?case=answer",
			"360x740",
			"G1",
			"#answer",
			"#confirm",
			"60",
			"30",
		]) {
			assert.ok(line.includes(part), line);
		}
	});
});
