// The visibility rules refuse a control that another element intercepts, text that is cut off and focus that a bar covers.
import { it } from "node:test";
import {
	WIDTH,
	HEIGHT,
	viewport,
	box,
	controlBox,
	center,
	corner,
	words,
	buildJudge,
	buildFindingsExpectation,
} from "./fixtures/address-visibility-fixture.mjs";
import { findVisibilityFindings } from "./rules.mjs";

const judge = buildJudge(findVisibilityFindings);

const expectFindings = buildFindingsExpectation(judge);

it("rejects a centre or corner intercepted by Confirm and a sampled point outside the viewport", () => {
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

it("accepts five points that reach the control or a descendant", () => {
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

it("rejects a cut-off heading, a trapped Start action and a pinned action found only after scroll", () => {
	const windowBox = box({ left: 0, top: 100, right: WIDTH, bottom: 680 });
	const clipped = {
		box: box({ left: 10, top: 660, right: 110, bottom: 710 }),
		bounds: windowBox,
	};
	const fits = {
		box: controlBox,
		bounds: box({ left: 0, top: 0, right: WIDTH, bottom: HEIGHT }),
	};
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

it("accepts a heading the window scroller reveals and a pinned action already in view", () => {
	const fits = {
		box: controlBox,
		bounds: box({ left: 0, top: 0, right: WIDTH, bottom: HEIGHT }),
	};
	const above = {
		box: box({ left: 10, top: -10, right: 110, bottom: 30 }),
		bounds: fits.bounds,
	};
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

it("diagnoses an open window with no painted heading", () => {
	expectFindings({ windows: [{ selector: "#setup", targets: [] }] }, [
		["G2", "#setup"],
	]);
});

it("rejects both edge spills and sideways document scroll", () => {
	const elements = [
		{
			selector: "#left",
			box: box({ left: -2, top: 0, right: 55, bottom: 40 }),
		},
		{
			selector: "#filters",
			box: box({ left: 10, top: 10, right: 362, bottom: 50 }),
		},
	];
	expectFindings({ viewport: { ...viewport, scrollWidth: 362 }, elements }, [
		["G3", "html"],
		["G3", "#left"],
		["G3", "#filters"],
	]);
});

it("accepts a pixel of rounding and decorative overflow marked by the page", () => {
	const elements = [
		{
			selector: "#filter",
			box: box({ left: -1, top: 10, right: 361, bottom: 50 }),
		},
		{
			selector: "#cloud",
			box: box({ left: -20, top: 10, right: 400, bottom: 50 }),
			decorative: true,
		},
	];
	expectFindings({ viewport: { ...viewport, scrollWidth: 361 }, elements }, []);
});

it("rejects focus covered by a fixed or sticky bar, even at a corner", () => {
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

it("accepts focus without a fixed or sticky cover", () => {
	const focus = [
		{
			selector: "#search",
			box: controlBox,
			points: [center, { ...corner, hit: "#sibling" }],
		},
	];
	expectFindings({ focus }, []);
});

it("rejects text clipped by its own box or an ancestor on either axis", () => {
	for (const [clipper, bounds] of [
		["#label", box({ left: 10, top: 10, right: 70, bottom: 50 })],
		["#panel", box({ left: 10, top: 10, right: 110, bottom: 35 })],
	]) {
		const textClips = [
			{ selector: "#label", clipper, text: words, box: controlBox, bounds },
		];
		expectFindings({ textClips }, [["G5", "#label"]]);
	}
});

it("requires a full accessible name on an intentional single-line ellipsis", () => {
	const clip = {
		selector: "#label",
		clipper: "#label",
		text: words,
		box: controlBox,
		bounds: box({ left: 10, top: 10, right: 70, bottom: 50 }),
		truncation: { fullText: words, name: "Partial name", singleLine: true },
	};
	expectFindings({ textClips: [clip] }, [["G5", "#label"]]);
	expectFindings(
		{
			textClips: [{ ...clip, truncation: { ...clip.truncation, name: words } }],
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
					bounds: box({ left: 10, top: 10, right: 70, bottom: 30 }),
					truncation: { fullText: words, name: words, singleLine: true },
				},
			],
		},
		[["G5", "#label"]],
	);
	expectFindings(
		{
			textClips: [
				{ ...clip, bounds: box({ left: 10, top: 10, right: 109, bottom: 50 }) },
			],
		},
		[],
	);
});

it("rejects a control and a line of text that a scroll box inside the page cuts, partly, wholly or at its top", () => {
	const scrollBox = box({ left: 0, top: 100, right: WIDTH, bottom: 650 });
	const cut = (selector, kind, at) => ({
		selector,
		kind,
		clipper: "#card",
		inWindow: false,
		box: at,
		bounds: scrollBox,
	});
	const scrollCuts = [
		cut(
			"#second",
			"control",
			box({ left: 10, top: 600, right: 110, bottom: 700 }),
		),
		cut(
			"#third",
			"control",
			box({ left: 10, top: 700, right: 110, bottom: 760 }),
		),
		cut(
			"#above",
			"control",
			box({ left: 10, top: 40, right: 110, bottom: 140 }),
		),
		{
			...cut(
				"#line",
				"text",
				box({ left: 10, top: 640, right: 200, bottom: 660 }),
			),
			text: words,
		},
	];
	expectFindings({ scrollCuts }, [
		["G9", "#second"],
		["G9", "#third"],
		["G9", "#above"],
		["G9", "#line"],
	]);
});

it("accepts content whole in its scroll box, a pixel of rounding, a cut along the sideways axis, a window and a panel pinned to the view", () => {
	const scrollBox = box({ left: 0, top: 100, right: WIDTH, bottom: 650 });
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
		cut("#whole", box({ left: 10, top: 120, right: 110, bottom: 160 })),
		cut("#rounding", box({ left: 10, top: 100, right: 110, bottom: 651 })),
		cut("#sideways", box({ left: 10, top: 120, right: 400, bottom: 160 })),
		cut("#in-window", box({ left: 10, top: 600, right: 110, bottom: 700 }), {
			inWindow: true,
		}),
		cut(
			"#in-pinned-panel",
			box({ left: 10, top: 600, right: 110, bottom: 700 }),
			{ pinned: true },
		),
	];
	expectFindings({ scrollCuts }, []);
});

it("judges what a scroll callback reveals as it judges the first view", () => {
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
					box: box({ left: 10, top: 600, right: 110, bottom: 700 }),
					bounds: box({ left: 0, top: 100, right: WIDTH, bottom: 650 }),
				},
			],
		},
	];
	expectFindings({ scrollObservations }, [["G9", "#revealed"]]);
});
