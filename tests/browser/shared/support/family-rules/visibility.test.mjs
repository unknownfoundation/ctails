// The visibility rules judge the controls under the view centre, interface words, cell values and the finding they report.
import assert from "node:assert/strict";
import { it } from "node:test";
import { formatVisibilityFinding, findVisibilityFindings } from "./rules.mjs";
import {
	WIDTH,
	HEIGHT,
	box,
	controlBox,
	center,
	buildJudge,
	buildFindingsExpectation,
} from "./fixtures/address-visibility-fixture.mjs";

const judge = buildJudge(findVisibilityFindings);

const expectFindings = buildFindingsExpectation(judge);

it("passes a control the centre of the view leaves under a tall bar when the strip the bar leaves free uncovers it", () => {
	const tallBar = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 700 }),
	};
	const presses = [
		{
			selector: "#in-the-strip",
			phase: "scrolled",
			box: box({ left: 16, top: 346, right: 150, bottom: 370 }),
			points: [
				{ x: 60, y: 358, hit: "#tabs > a", reaches: false, cover: tallBar },
			],
		},
		{
			selector: "#in-the-strip",
			phase: "cleared",
			box: box({ left: 16, top: 700, right: 150, bottom: 724 }),
			points: [{ x: 60, y: 712, hit: "#in-the-strip", reaches: true }],
		},
	];
	expectFindings({ presses }, []);
});

it("refuses a control the centre of the view leaves under a bar that leaves no strip free", () => {
	const wholeView = {
		selector: "#tabs",
		position: "fixed",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: HEIGHT }),
	};
	const presses = [
		{
			selector: "#no-strip",
			phase: "scrolled",
			box: box({ left: 16, top: 358, right: 150, bottom: 382 }),
			points: [
				{ x: 60, y: 370, hit: "#tabs > a", reaches: false, cover: wholeView },
			],
		},
		{
			selector: "#no-strip",
			phase: "cleared",
			box: box({ left: 16, top: 740, right: 150, bottom: 764 }),
			points: [{ x: 60, y: 752, hit: null, reaches: false }],
		},
	];
	expectFindings({ presses }, [["G1", "#no-strip"]]);
});

it("still finds at load a control a bar covers in part, one a bar of another box covers, and one a plain element covers", () => {
	const bar = {
		selector: "#tabs",
		position: "sticky",
		box: box({ left: 0, top: 0, right: WIDTH, bottom: 20 }),
	};
	const press = (selector, points) => ({
		selector,
		phase: "initial",
		box: box({ left: 16, top: -8, right: 150, bottom: 28 }),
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
		press("#under-an-element", [{ x: 60, y: 10, hit: "#ad", reaches: false }]),
	];
	expectFindings({ presses }, [
		["G1", "#half-behind-bar"],
		["G1", "#taller-than-bar"],
		["G1", "#under-an-element"],
	]);
});

it("sees an empty clip rectangle as clipped away and a clip leaving a visible area as shown", () => {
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

it("leaves a window that flows with the page to the page scroll and still checks a pinned window", () => {
	const off = {
		box: box({ left: 10, top: 12000, right: 110, bottom: 12040 }),
		bounds: box({ left: 0, top: 12000, right: WIDTH, bottom: HEIGHT }),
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

it("passes interface words and a plain word inside a phrase, and finds a key shown as a label", () => {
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

it("accepts equal values in the cells of one row, each read under its own heading, and still finds equal lines", () => {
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

it("leaves running links, a caption, rotated cards and an item out of the flow, and still finds a row of unequal controls", () => {
	const rows = [
		{
			selector: "#foot-row",
			children: [
				{
					selector: "#words",
					box: box({ left: 0, top: 0, right: 100, bottom: 20 }),
				},
				{
					selector: "#maker",
					box: box({ left: 124, top: 0, right: 224, bottom: 20 }),
				},
				{
					selector: "#about",
					box: box({ left: 248, top: 0, right: 348, bottom: 20 }),
				},
				{
					selector: "#version",
					box: box({ left: 560, top: 0, right: 600, bottom: 20 }),
					outOfFlow: true,
				},
			],
		},
		{
			selector: "#fan",
			children: [
				{
					selector: "#card-one",
					box: box({ left: 0, top: 0, right: 100, bottom: 150 }),
					transformed: true,
				},
				{
					selector: "#card-two",
					box: box({ left: 30, top: 0, right: 130, bottom: 150 }),
					transformed: true,
				},
				{
					selector: "#card-three",
					box: box({ left: 95, top: 0, right: 195, bottom: 150 }),
					transformed: true,
				},
			],
		},
		{
			selector: "#running-text",
			children: [
				{
					selector: "#link-one",
					box: box({ left: 0, top: 0, right: 100, bottom: 20 }),
					inline: true,
				},
				{
					selector: "#link-two",
					box: box({ left: 0, top: 24, right: 40, bottom: 68 }),
					inline: true,
				},
			],
		},
		{
			selector: "#finder",
			children: [
				{
					selector: "#label",
					box: box({ left: 0, top: 10, right: 40, bottom: 34 }),
					caption: true,
				},
				{
					selector: "#field",
					box: box({ left: 48, top: 0, right: 200, bottom: 44 }),
				},
				{
					selector: "#go",
					box: box({ left: 208, top: 0, right: 250, bottom: 44 }),
				},
			],
		},
		{
			selector: "#uneven",
			children: [
				{
					selector: "#tall",
					box: box({ left: 0, top: 0, right: 40, bottom: 44 }),
				},
				{
					selector: "#short",
					box: box({ left: 48, top: 0, right: 88, bottom: 36 }),
				},
			],
		},
	];
	expectFindings({ rows }, [["G8", "#uneven"]]);
});

it("accepts a trailing group pushed to the end of its container and still finds unequal gaps before it", () => {
	const item = (selector, left, right) => ({
		selector,
		box: box({ left, top: 0, right, bottom: 52 }),
	});
	const bounds = box({ left: 0, top: 0, right: 1440, bottom: 52 });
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
