// Source links share their shape and spacing. Forest's verdict uses the full target height as the chip face.
// Usage:
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { browser } from "../support/browser-session.mjs";
import {
	PHONE,
	PORT,
	VIEWS,
	builtAddress,
} from "../support/look/built-pages.mjs";
import { registerSourceLinkSpacingCases } from "./register-source-link-spacing-cases.mjs";
import { registerSourceLinkNavigationCases } from "./register-source-link-navigation-cases.mjs";

// the pages that show source links, one or more a product
const PAGES = {
	cloudballoon: ["index.html?screen=question&state=right"],
	cloudforest: ["index.html?screen=table&game=last-card&state=right"],
	cloudsoup: ["storage/index.html?search=qldb"],
	cloudsunset: ["index.html#snowball-edge", "index.html#amazon-chime"],
};

const INLINE_CHIP_GAP = 8;

const CHIP_FACE = 32;

const CHIP_TARGET = 44;

const STACKED_CHIP_GAP = CHIP_TARGET - CHIP_FACE;

const CHIP_SPACING = 8;

const COMPACT_PADDING = 4;

const COMPACT_MARK_GAP = 1;

const COMPACT_MARK_SIZE = 12;

const CHIP_MARK_SIZE = 16;

const COMPACT_WIDTH = 384;

const WCAG_MINIMUM_TARGET = 24;

const SNOWBALL_LINK_COUNT = 3;

const NARROW_PHONE = { ...PHONE, width: 320, height: 568 };

const measureSourceLinks = () => {
	const visible = [...document.querySelectorAll(".source-link")].filter(
		(link) =>
			link.getBoundingClientRect().height > 0 &&
			!link.closest(".about-sheet-body"),
	);
	const boxOf = (link) => {
		const style = getComputedStyle(link),
			box = link.getBoundingClientRect();
		const label = link.firstElementChild.getBoundingClientRect(),
			mark = link.querySelector("svg").getBoundingClientRect();
		return {
			large: Boolean(link.closest(".source-links-large")),
			compact: Boolean(link.closest(".source-links-compact")),
			top: box.top,
			left: box.left,
			right: box.right,
			bottom: box.bottom,
			height: box.height,
			placement: (() => {
				if (link.closest(".card")) {
					return "entry";
				}
				if (link.closest(".section-lists")) {
					return "rail";
				}
				return null;
			})(),
			packed: Boolean(link.closest(".card .source-links:has(> :nth-child(4))")),
			padding: [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)],
			markSize: Math.round(mark.width),
			markGap: Math.round(mark.left - label.right),
			isOneLine: box.height <= parseFloat(style.minBlockSize) + 1,
			size: [style.fontSize, style.fontWeight, style.borderTopLeftRadius].join(
				" ",
			),
		};
	};
	const boxes = visible.map(boxOf);
	const gaps = [];
	visible.forEach((link, index) => {
		const next = visible[index + 1];
		if (!next) return;
		const group = link.closest(".source-links");
		if (!group || group !== next.closest(".source-links")) return;
		const [a, b] = [boxes[index], boxes[index + 1]];
		const inline = Math.abs(a.top - b.top) < 1;
		if (!(inline || (a.isOneLine && b.isOneLine))) return;
		gaps.push({
			large: a.large,
			inline,
			pixels: inline ? b.left - a.right : b.top - a.bottom,
		});
	});
	return {
		oneLine: boxes.filter((box) => box.isOneLine),
		gaps,
		placed: boxes.filter((box) => box.placement),
	};
};

const measureHeadingMarks = () => {
	const headings = [];
	for (const heading of document.querySelectorAll(".section-head > h3")) {
		const section = heading.closest(".section");
		const row = section.lastElementChild;
		const mark = row.matches("[data-web-search]") ? row : null;
		if (!mark) continue;
		const plateBox = heading.getBoundingClientRect(),
			markBox = mark.getBoundingClientRect();
		const range = document.createRange();
		range.selectNodeContents(heading);
		const lines = new Set([...range.getClientRects()].map((box) => box.top))
			.size;
		headings.push({
			text: heading.textContent.trim(),
			lines,
			bottom: plateBox.bottom,
			mark: markBox.top,
			followsBody:
				markBox.top >=
				mark.previousElementSibling.getBoundingClientRect().bottom,
		});
	}
	return headings;
};

// the two links of the first fact that shows two
const groupTops = (count, scope) => {
	const selector = ".source-link:not([data-web-search])";
	const group = [...document.querySelectorAll(scope)].find(
		(list) => list.querySelectorAll(selector).length === count,
	);
	return group
		? [...group.querySelectorAll(selector)].map(
				(link) => link.getBoundingClientRect().top,
			)
		: [];
};

const browserSession = { tab: undefined };

const seen = [];

test.beforeAll(async () => {
	browserSession.tab = await browser(PORT, { settled: true, steady: true });
	for (const [product, addresses] of Object.entries(PAGES)) {
		for (const view of VIEWS) {
			for (const address of addresses) {
				assert.ok(
					await browserSession.tab.load(builtAddress(product, address), view),
					`${product} ${address} opens`,
				);
				seen.push({
					product,
					address,
					width: view.width,
					...(await browserSession.tab.js(
						`(${measureSourceLinks.toString()})()`,
					)),
				});
			}
		}
	}
});

test.afterAll(async () => {
	await browserSession.tab?.close();
});

test.describe("The source link on the four products", () => {
	registerSourceLinkSpacingCases({
		pages: PAGES,
		seen,
		compactWidth: COMPACT_WIDTH,
		compactPadding: COMPACT_PADDING,
		chipSpacing: CHIP_SPACING,
		compactMarkGap: COMPACT_MARK_GAP,
		compactMarkSize: COMPACT_MARK_SIZE,
		chipMarkSize: CHIP_MARK_SIZE,
		chipTarget: CHIP_TARGET,
		chipFace: CHIP_FACE,
		wcagMinimumTarget: WCAG_MINIMUM_TARGET,
		inlineChipGap: INLINE_CHIP_GAP,
		stackedChipGap: STACKED_CHIP_GAP,
		narrowPhone: NARROW_PHONE,
		measureHeadingMarks,
		liveBindings: browserSession,
	});

	registerSourceLinkNavigationCases({
		pages: PAGES,
		groupTops,
		snowballLinkCount: SNOWBALL_LINK_COUNT,
		inlineChipGap: INLINE_CHIP_GAP,
		liveBindings: browserSession,
	});
});
