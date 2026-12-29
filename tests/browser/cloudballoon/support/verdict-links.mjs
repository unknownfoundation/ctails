// Check the approved quiz changes in the built browser at each address-suite width.
import assert from "node:assert/strict";
import { buildBalloonSetupAndQuestionActionCases } from "./build-balloon-setup-and-question-action-cases.mjs";
import { buildBalloonVerdictEvidenceCases } from "./build-balloon-verdict-evidence-cases.mjs";
import { buildBalloonResultAndSourceCases } from "./build-balloon-result-and-source-cases.mjs";

const STORAGE_PATTERN = /Storage/;

const TIME_PATTERN = /^(?:1:59|2:00)$/;

const VISIBLE_EDGE_TOLERANCE = 1;

const PHONE_WIDTH = 360;

const FRESH_SITTING_LENGTH = 8;

const PAST_CARD = 80;

const FINISH_FLAG = {
	phone: { cloud: 84, pole: 96 },
	desktop: { cloud: 144, pole: 132 },
};

const SERVICE_ART = 24,
	SERVICE_FRAME = 32;

const SOURCE_CHIP_HEIGHT = 32,
	NARROW_SOURCE_WIDTH = 384,
	NARROW_CHIP_PADDING = 4,
	CHIP_PADDING = 8,
	MARK_GAP = 8,
	NARROW_MARK_WIDTH = 12,
	MARK_WIDTH = 16,
	CHIP_GAP = 8;

const QUIET_GROUND = "rgb(214, 231, 247)";

const SELECTION_GROUND = [255, 200, 61];

const LONG_WRONG_REASON =
	"Paid interface endpoints serve on-premises networks, cross-Region VPC peers and transit gateway paths. Gateway endpoints exclude them.";

const VERDICT_REASONS = [
	[
		"screen=question&state=wrong&example=long-wrong-answer",
		"object.json#questions[22]",
		[
			[
				0,
				"From a virtual private cloud (VPC) through a gateway endpoint, which needs no internet gateway and adds no charge",
			],
			[1, LONG_WRONG_REASON],
		],
	],
	[
		"screen=question&state=right",
		"object.json#questions[2]",
		[[0, "Sends notifications when certain events happen in an S3 bucket"]],
	],
	[
		"screen=question&state=time-up",
		"object.json#questions[2]",
		[[0, "Sends notifications when certain events happen in an S3 bucket"]],
	],
	[
		"screen=question&state=wrong&example=type-answers",
		"file-system.json#questions[18]",
		[
			[
				0,
				"Base throughput follows Standard data size; credits accrue when use falls below that rate",
			],
			[
				1,
				"The default mode; it scales throughput by itself, so you provision none",
			],
		],
	],
	[
		"screen=question&state=wrong&example=evidence",
		"file-system.json#questions[8]",
		[
			[
				0,
				"A shared file system that many servers mount over NFS (Network File System)",
			],
			[
				1,
				"Stages file data from separate storage systems in an AWS cache for fast processing",
			],
		],
	],
	[
		"screen=question&state=right&example=paired-services",
		"query-and-search.json#questions[11]",
		[
			[
				1,
				"Vector search compares embeddings to find semantically similar items",
			],
			[2, "Redshift is built for fast batch analysis and reporting"],
		],
	],
];

const close = (actual, expected, description) =>
	assert.ok(
		Math.abs(actual - expected) <= VISIBLE_EDGE_TOLERANCE,
		`${description}: ${actual} vs ${expected}`,
	);

const confirmReachable = async (page) => {
	return await page.read(() => {
		const confirm = document.querySelector(".is-current .confirm-two");
		confirm.scrollIntoView({ block: "center", behavior: "instant" });
		const { x, y, width, height } = confirm.getBoundingClientRect();
		const notice = document.querySelector(".page-notice:popover-open");
		return (
			y >= 0 &&
			y + height <= (notice?.getBoundingClientRect().top ?? innerHeight) &&
			confirm.contains(document.elementFromPoint(x + width / 2, y + height / 2))
		);
	});
};

export const reachConfirmWithNotice = async (page) => {
	assert.ok(
		await page.read(() =>
			Boolean(document.querySelector(".page-notice:popover-open")),
		),
		"the lost-answers notice is open",
	);
	assert.notEqual(
		await page.read(() => getComputedStyle(document.documentElement).overflowY),
		"hidden",
		"the notice leaves the question scrollable",
	);
	assert.equal(
		await confirmReachable(page),
		true,
		"Confirm is reachable above the notice without dismissing it",
	);
};

const dismissLossBeforeConfirm = async ({ page, press }) => {
	const picks = () =>
		page.read(() =>
			[
				...document.querySelectorAll(
					'.is-current .choice[data-state="picked"]',
				),
			].map((choice) => choice.textContent),
		);
	const before = await picks();
	await reachConfirmWithNotice(page);
	await press("[data-notice-acknowledge]");
	await page.until(
		() => !document.querySelector(".page-notice:popover-open"),
		"Got it dismisses the notice",
	);
	assert.equal(
		await confirmReachable(page),
		true,
		"Confirm is reachable after dismissing the notice",
	);
	assert.deepEqual(await picks(), before);
};

const selectLinkText = async (page, selector, name) => {
	return await page.read(
		async (targetSelector, matchedName) => {
			const link = [...document.querySelectorAll(targetSelector)].find(
				(targetLink) => targetLink.innerText.trim().startsWith(matchedName),
			);
			if (!link) throw new Error(`Missing link to select: ${matchedName}`);
			link.scrollIntoView({ block: "center", behavior: "instant" });
			link.focus({ preventScroll: true });
			const range = document.createRange();
			const text = link.querySelector("[data-field]") ?? link.firstChild;
			range.selectNodeContents(text);
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			await new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			);
			const lines = [...range.getClientRects()].map(
				({ left, right, top, bottom }) => ({
					left,
					right,
					top: top + scrollY,
					bottom: bottom + scrollY,
				}),
			);
			return { selected: String(selection).trim(), lines };
		},
		selector,
		name,
	);
};

const expectSelectionPaint = async (rowHasColour, lines, name) => {
	for (const { top, bottom, left, right } of lines) {
		assert.ok(
			await rowHasColour({
				y: Math.floor((top + bottom) / 2),
				left,
				right,
				colour: SELECTION_GROUND,
			}),
			`${name} has visible amber selection on each line`,
		);
	}
	if (lines.length !== 2) return;
	const [first, second] = lines;
	assert.ok(
		second.top - first.bottom >= 1,
		`${name} selected lines are at least 1 px apart`,
	);
	assert.equal(
		await rowHasColour({
			y: Math.ceil(first.bottom),
			left: Math.max(first.left, second.left),
			right: Math.min(first.right, second.right),
			colour: SELECTION_GROUND,
		}),
		false,
		`${name} has a clear painted gap`,
	);
};

export const measureBalloonVerdictLinks = () => {
	const search = document.querySelector(
		".is-current .choice-explanation .source-links-compact > [data-web-search]",
	);
	const row = search?.parentElement;
	const explanation = row?.closest(".choice-explanation");
	const plate = explanation
		?.closest(".choices > li")
		?.querySelector(".choice > span");
	const chips = row
		? [...row.children].map((chip) => {
				const label = chip.firstElementChild;
				const range = document.createRange();

				range.selectNodeContents(label);

				const lines = new Set(
					[...range.getClientRects()]
						.filter((box) => box.width && box.height)
						.map((box) => box.top),
				);
				const style = getComputedStyle(chip);
				const mark = chip.querySelector("svg").getBoundingClientRect();

				return {
					name: chip.innerText.trim(),
					box: chip.getBoundingClientRect().toJSON(),
					lines: lines.size,
					size: [
						style.fontSize,
						style.fontWeight,
						style.borderTopLeftRadius,
					].join(" "),
					padding: [
						parseFloat(style.paddingLeft),
						parseFloat(style.paddingRight),
					],
					minimumHeight: parseFloat(style.minBlockSize),
					markGap: Math.round(mark.left - label.getBoundingClientRect().right),
					markSize: Math.round(mark.width),
				};
			})
		: [];

	return {
		chips,
		row: row?.getBoundingClientRect().toJSON(),
		explanation: explanation?.getBoundingClientRect().toJSON(),
		plate: plate?.getBoundingClientRect().toJSON(),
		scrollWidth: document.documentElement.scrollWidth,
	};
};

export const checkBalloonVerdictLinks = (report, width) => {
	const { chips, row, explanation, plate, scrollWidth } = report;

	assert.deepEqual(
		chips.map((chip) => chip.name),
		["Cloud Soup", "AWS page", "Search the web"],
	);
	assert.ok(row && explanation && plate);
	assert.ok(scrollWidth <= width);

	const isInside = (outer, inner) =>
		inner.left >= outer.left &&
		inner.right <= outer.right &&
		inner.top >= outer.top &&
		inner.bottom <= outer.bottom;

	assert.ok(
		isInside(explanation, row),
		`Verdict source row leaves the explanation. ${JSON.stringify(report)}`,
	);

	const isNarrow = width <= NARROW_SOURCE_WIDTH;
	const inset = isNarrow ? NARROW_CHIP_PADDING : CHIP_PADDING;

	for (const {
		box,
		lines,
		size,
		padding,
		minimumHeight,
		markGap,
		markSize,
	} of chips) {
		assert.ok(isInside(explanation, box), JSON.stringify(report));
		assert.ok(
			box.left >= Math.max(0, plate.left) &&
				box.right <= Math.min(width, plate.right),
			JSON.stringify(report),
		);
		assert.ok(lines >= 1 && lines <= 2, JSON.stringify(report));
		assert.equal(size, "16px 700 8px");
		assert.deepEqual(padding, [inset, inset]);
		assert.equal(minimumHeight, SOURCE_CHIP_HEIGHT);
		assert.ok(box.height >= minimumHeight, JSON.stringify(report));
		assert.equal(markGap, isNarrow ? 1 : MARK_GAP);
		assert.equal(markSize, isNarrow ? NARROW_MARK_WIDTH : MARK_WIDTH);
	}
	assert.equal(new Set(chips.map(({ box }) => box.top)).size, 1);
	for (const [index, { box }] of chips.slice(1).entries())
		assert.equal(Math.round(box.left - chips[index].box.right), CHIP_GAP);
};

export const balloonReviewCases = [
	...buildBalloonSetupAndQuestionActionCases({
		freshSittingLength: FRESH_SITTING_LENGTH,
		storagePattern: STORAGE_PATTERN,
		timePattern: TIME_PATTERN,
		phoneWidth: PHONE_WIDTH,
		close,
		longWrongReason: LONG_WRONG_REASON,
		dismissLossBeforeConfirm,
		pastCard: PAST_CARD,
	}),
	...buildBalloonVerdictEvidenceCases({ verdictReasons: VERDICT_REASONS }),
	...buildBalloonResultAndSourceCases({
		phoneWidth: PHONE_WIDTH,
		finishFlag: FINISH_FLAG,
		close,
		serviceFrame: SERVICE_FRAME,
		quietGround: QUIET_GROUND,
		serviceArt: SERVICE_ART,
		selectLinkText,
		expectSelectionPaint,
		sourceChipHeight: SOURCE_CHIP_HEIGHT,
		checkBalloonVerdictLinks,
		measureBalloonVerdictLinks,
	}),
];
