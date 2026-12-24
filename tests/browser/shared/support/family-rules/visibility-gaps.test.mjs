// The visibility rules measure uneven gaps, hidden text and the controls a pinned bar covers.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	WIDTH,
	box,
	controlBox,
	center,
	corner,
	list,
	buildJudge,
	buildFindingsExpectation,
} from "./fixtures/address-visibility-fixture.mjs";
import { findVisibilityFindings } from "./rules.mjs";

const judge = buildJudge(findVisibilityFindings);

const expectFindings = buildFindingsExpectation(judge);

const row = "#tools";

const controlRows = ({ middleHeight, rightLeft, extra = [] }) => [
	{
		selector: row,
		children: [
			{
				selector: "#left",
				box: box({ left: 0, top: 0, right: 40, bottom: 40 }),
			},
			{
				selector: "#mid",
				box: box({ left: 48, top: 0, right: 88, bottom: middleHeight }),
			},
			{
				selector: "#right",
				box: box({
					left: rightLeft,
					top: 0,
					right: rightLeft + 40,
					bottom: 40,
				}),
			},
			...extra,
		],
	},
];

it("rejects uneven gaps in a list or control row and unequal heights on that row", () => {
	const lists = [
		{
			selector: list,
			children: [
				{
					selector: "#a",
					box: box({ left: 0, top: 0, right: 200, bottom: 40 }),
				},
				{
					selector: "#b",
					box: box({ left: 0, top: 48, right: 200, bottom: 88 }),
				},
				{
					selector: "#c",
					box: box({ left: 0, top: 100, right: 200, bottom: 140 }),
				},
			],
		},
	];
	const rows = controlRows({ middleHeight: 44, rightLeft: 100 });
	expectFindings({ lists, rows }, [
		["G8", list],
		["G8", row],
		["G8", row],
	]);
});

it("accepts height and gap differences of one pixel, including a separate wrapped row", () => {
	const rows = controlRows({
		middleHeight: 41,
		rightLeft: 97,
		extra: [
			{
				selector: "#below",
				box: box({ left: 0, top: 60, right: 40, bottom: 112 }),
			},
		],
	});
	expectFindings({ rows }, []);
});

it("ignores a closed inert panel lying wholly beside the viewport but not an inert one that shows or a live one", () => {
	const closed = {
		selector: "#side",
		box: box({ left: -336, top: 0, right: -24, bottom: 44 }),
		inert: true,
	};
	const elements = [
		closed,
		{
			selector: "#shows",
			box: box({ left: -50, top: 0, right: 200, bottom: 44 }),
			inert: true,
		},
		{
			selector: "#not-marked",
			box: box({ left: -336, top: 60, right: -24, bottom: 104 }),
			inert: false,
		},
	];
	expectFindings({ elements }, [
		["G3", "#shows"],
		["G3", "#not-marked"],
	]);
});

it("measures an element only where its non-scrolling clipping ancestor lets it show", () => {
	const wide = box({ left: 191, top: 468, right: 451, bottom: 612 });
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

it("ignores text with no visible part, such as a label kept for a screen reader, and still finds a cut word", () => {
	const hidden = {
		selector: "#label-word",
		clipper: "#label-word",
		text: "Cloud",
		box: box({ left: -2812, top: 14, right: -2771, bottom: 34 }),
		bounds: box({ left: 68, top: 16, right: 110, bottom: 36 }),
		hidden: true,
	};
	const cut = {
		...hidden,
		selector: "#cut-word",
		hidden: false,
		box: box({ left: 50, top: 14, right: 120, bottom: 34 }),
	};
	expectFindings({ textClips: [hidden, cut] }, [["G5", "#cut-word"]]);
});

it("does not press a control kept off screen, wholly clipped away, or larger than the view; it finds the rest", () => {
	const missed = { x: 80, y: -34, hit: null, reaches: false };
	const press = (selector, over) => ({
		selector,
		phase: "scrolled",
		box: box({ left: 16, top: -54, right: 193, bottom: -14 }),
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
			box: box({ left: 0, top: -100, right: 360, bottom: 900 }),
			points: [{ x: 5, y: -99, hit: null, reaches: false }],
		}),
		press("#half-above", {
			box: box({ left: 16, top: -10, right: 193, bottom: 30 }),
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

it("treats a hit on the control a label stands for as reaching, and still finds a label covered by another element", () => {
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

it("forgives a corner beside a rotated card and a card of one hand covered by its neighbour, not a foreign cover", () => {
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

it("passes a control a pinned bar covers at the landing position when the scroll below the bar leaves it uncovered, whole or in part", () => {
	const tabs = {
		selector: "#tabs",
		position: "sticky",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 52 }),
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
			box: box({ left: 16, top: -8, right: 150, bottom: 28 }),
			points: [behind, { ...behind, x: 20, y: 4 }],
		},
		{
			selector: "#tucked",
			phase: "cleared",
			box: box({ left: 16, top: 52, right: 150, bottom: 88 }),
			points: [clear],
		},
		// half behind the bar at the landing, uncovered once scrolled below it
		{
			selector: "#half",
			phase: "initial",
			box: box({ left: 16, top: 30, right: 150, bottom: 66 }),
			points: [
				{ ...behind, y: 40 },
				{ x: 60, y: 60, hit: "#half", reaches: true },
			],
		},
		{
			selector: "#half",
			phase: "cleared",
			box: box({ left: 16, top: 52, right: 150, bottom: 88 }),
			points: [{ ...clear, hit: "#half" }],
		},
	];
	expectFindings({ presses }, []);
});

it("refuses a control a pinned bar covers at every scroll position, or covers where nothing shows a scroll uncovers it", () => {
	const tabs = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 52 }),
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
			box: box({ left: 16, top: 10, right: 150, bottom: 46 }),
			points: [covered],
		},
		{
			selector: "#stuck",
			phase: "cleared",
			box: box({ left: 16, top: 10, right: 150, bottom: 46 }),
			points: [covered],
		},
		// covered by the bar at the landing and not measured after a scroll: nothing shows it can be uncovered
		{
			selector: "#never-cleared",
			phase: "initial",
			box: box({ left: 16, top: -8, right: 150, bottom: 28 }),
			points: [covered],
		},
		{
			selector: "#after-scroll",
			phase: "scrolled",
			box: box({ left: 16, top: -8, right: 150, bottom: 28 }),
			points: [covered],
		},
		// the scroll below the bar is judged like any other position
		{
			selector: "#cleared-under-bar",
			phase: "cleared",
			box: box({ left: 16, top: 10, right: 150, bottom: 46 }),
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

it("refuses a control a plain element covers beside the bar, though the scroll below the bar leaves it uncovered", () => {
	const tabs = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 52 }),
	};
	const presses = [
		{
			selector: "#under-both",
			phase: "initial",
			box: box({ left: 16, top: 30, right: 150, bottom: 66 }),
			points: [
				{ x: 60, y: 40, hit: "#tabs > a", reaches: false, cover: tabs },
				{ x: 60, y: 60, hit: "#ad", reaches: false },
			],
		},
		{
			selector: "#under-both",
			phase: "cleared",
			box: box({ left: 16, top: 52, right: 150, bottom: 88 }),
			points: [{ x: 60, y: 70, hit: "#under-both", reaches: true }],
		},
	];
	expectFindings({ presses }, [["G1", "#under-both"]]);
});

it("refuses a control the bar covers when only another control was uncovered by a scroll", () => {
	const tabs = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 52 }),
	};
	const presses = [
		{
			selector: "#covered-alone",
			phase: "initial",
			box: box({ left: 16, top: -8, right: 150, bottom: 28 }),
			points: [{ x: 60, y: 10, hit: "#tabs > a", reaches: false, cover: tabs }],
		},
		{
			selector: "#uncovered-neighbour",
			phase: "cleared",
			box: box({ left: 16, top: 52, right: 150, bottom: 88 }),
			points: [{ x: 60, y: 70, hit: "#uncovered-neighbour", reaches: true }],
		},
	];
	expectFindings({ presses }, [["G1", "#covered-alone"]]);
});

it("refuses a control the strip below the bar is too short to hold, and names the load position as the finding", () => {
	const tabs = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 700 }),
	};
	const presses = [
		{
			selector: "#too-tall-for-the-strip",
			phase: "initial",
			box: box({ left: 16, top: 10, right: 150, bottom: 90 }),
			points: [{ x: 60, y: 50, hit: "#tabs > a", reaches: false, cover: tabs }],
		},
		{
			selector: "#too-tall-for-the-strip",
			phase: "cleared",
			box: box({ left: 16, top: 700, right: 150, bottom: 780 }),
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
