// Source links share their shape and spacing. Forest's verdict uses the full target height as the chip face.
//   node --test tests/look/source-link-measure.test.mjs
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { browser, sleep } from "../lib/browser.mjs";
import { addressPage } from "../addresses/page.mjs";
import {
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../addresses/source-targets.mjs";
import { measureVisibility } from "../addresses/visibility/measure.mjs";
import { findVisibilityFindings } from "../addresses/visibility/rules.mjs";
import { DESKTOP, PHONE, PORT, VIEWS, builtAddress } from "./built-address.mjs";

// the pages that show source links, one or more a product
const PAGES = {
	cloudballoon: ["index.html?state=right"],
	cloudforest: ["index.html?state=right"],
	cloudsoup: ["storage/index.html?q=qldb"],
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
const BALLOON_VERDICT_LINK_COUNT = 3;
const NARROW_PHONE = { ...PHONE, width: 320, height: 568 };
// A new tab can become visible to the browser before its local address is reported.
const TAB_POLLS = 40;
const TAB_POLL_MS = 50;

function measureSourceLinks() {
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
			large: !!link.closest(".source-links-large"),
			compact: !!link.closest(".source-links-compact"),
			top: box.top,
			left: box.left,
			right: box.right,
			bottom: box.bottom,
			height: box.height,
			placement: link.closest(".card")
				? "entry"
				: link.closest(".sec-lists")
					? "rail"
					: null,
			packed: !!link.closest(".card .source-links:has(> :nth-child(4))"),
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
		if (!inline && (!a.isOneLine || !b.isOneLine)) return;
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
}

function measureHeadingMarks() {
	const headings = [];
	for (const heading of document.querySelectorAll(".sec-head > h3")) {
		const section = heading.closest(".sec");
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
}

// the two links of the first fact that shows two
function groupTops(count, scope, answers = false) {
	const selector = answers
		? ".source-link"
		: ".source-link:not([data-web-search])";
	const group = [...document.querySelectorAll(scope)].find(
		(list) => list.querySelectorAll(selector).length === count,
	);
	return group
		? [...group.querySelectorAll(selector)].map(
				(link) => link.getBoundingClientRect().top,
			)
		: [];
}

let tab;
const seen = [];
before(async () => {
	tab = await browser(PORT, { settled: true, steady: true });
	for (const [product, addresses] of Object.entries(PAGES)) {
		for (const view of VIEWS) {
			for (const address of addresses) {
				assert.ok(
					await tab.load(builtAddress(product, address), view),
					`${product} ${address} opens`,
				);
				seen.push({
					product,
					address,
					width: view.width,
					...(await tab.js(`(${measureSourceLinks.toString()})()`)),
				});
			}
		}
	}
});
after(async () => {
	await tab?.close();
});

describe("The source link on the four products", () => {
	it("shares type and corner with full-height faces in Forest verdicts", () => {
		for (const product of Object.keys(PAGES))
			for (const { width } of VIEWS) {
				assert.ok(
					seen.some(
						(page) =>
							page.product === product &&
							page.width === width &&
							page.oneLine.length,
					),
					`${product} shows a source link of one line at ${width}`,
				);
			}
		const sizes = new Set(
			seen.flatMap((page) => page.oneLine.map((link) => link.size)),
		);
		assert.equal(
			sizes.size,
			1,
			"sizes of source links: " + [...sizes].join(" / "),
		);
		for (const { oneLine, width } of seen)
			for (const link of oneLine) {
				const compact = link.compact && width <= COMPACT_WIDTH;
				const inset = compact || link.packed ? COMPACT_PADDING : CHIP_SPACING;
				assert.deepEqual(link.padding, [inset, inset]);
				assert.equal(link.markGap, compact ? COMPACT_MARK_GAP : CHIP_SPACING);
				assert.equal(
					link.markSize,
					compact ? COMPACT_MARK_SIZE : CHIP_MARK_SIZE,
				);
				assert.ok(
					Math.abs(link.height - (link.large ? CHIP_TARGET : CHIP_FACE)) <= 1,
				);
				assert.ok(link.height >= WCAG_MINIMUM_TARGET);
			}
	});

	for (const placement of ["entry", "rail"]) {
		it(`LS.05 keeps even ${placement} chip padding and 8 px mark gaps at both widths`, () => {
			for (const { width } of VIEWS) {
				const links = seen
					.filter(
						(page) => page.product === "cloudsunset" && page.width === width,
					)
					.flatMap((page) =>
						page.placed.filter((link) => link.placement === placement),
					);
				assert.ok(links.length, `Sunset shows ${placement} chips at ${width}`);
				for (const link of links) {
					const inset = link.packed ? COMPACT_PADDING : CHIP_SPACING;
					assert.deepEqual(
						link.padding,
						[inset, inset],
						`${placement} padding at ${width}`,
					);
					assert.equal(
						link.markGap,
						CHIP_SPACING,
						`${placement} mark gap at ${width}`,
					);
				}
			}
		});
	}

	it("LS.05 L.01 L2 L2a separates inline chips by 8 px and stacked 32 px faces by 12 px on every product", () => {
		for (const product of Object.keys(PAGES))
			for (const { width } of VIEWS) {
				assert.ok(
					seen.some(
						(page) =>
							page.product === product &&
							page.width === width &&
							page.gaps.length,
					),
					`${product} shows a neighbouring pair at ${width}`,
				);
			}
		for (const { product, address, width, gaps } of seen) {
			const state = `${product} ${address} at ${width}`;
			for (const { large, inline, pixels } of gaps) {
				assert.equal(
					Math.round(pixels),
					inline || large ? INLINE_CHIP_GAP : STACKED_CHIP_GAP,
					state,
				);
			}
		}
	});

	it("A18 shares one top between the two citations and Search the web at 360", async () => {
		assert.ok(
			await tab.load(
				builtAddress("cloudballoon", PAGES.cloudballoon[0]),
				PHONE,
			),
		);
		const tops = await tab.js(
			`(${groupTops.toString()})(${BALLOON_VERDICT_LINK_COUNT}, ".source-links-compact", true)`,
		);
		assert.equal(tops.length, BALLOON_VERDICT_LINK_COUNT);
		assert.equal(new Set(tops).size, 1);
	});

	it("A18 fits the verdict row with Search the web at 320 without horizontal overflow", async () => {
		const { width } = NARROW_PHONE;
		assert.ok(
			await tab.load(
				builtAddress("cloudballoon", PAGES.cloudballoon[0]),
				NARROW_PHONE,
			),
		);
		const report = await tab.js(`(() => {
      const link = document.querySelector('.source-links-compact [data-web-search]');
      const row = link?.parentElement;
      const boxes = row ? [...row.children].map(child => child.getBoundingClientRect().toJSON()) : [];
      const frame = row?.closest('.choice-explanation')?.getBoundingClientRect().toJSON();
      return { boxes, frame, scrollWidth: document.documentElement.scrollWidth };
    })()`);
		assert.equal(report.boxes.length, BALLOON_VERDICT_LINK_COUNT);
		assert.ok(report.scrollWidth <= width);
		for (const box of report.boxes) {
			assert.ok(box.left >= Math.max(0, report.frame.left));
			assert.ok(box.right <= Math.min(width, report.frame.right));
		}
	});

	it("L.02 L3 A19 puts the source row after section content with single-line and wrapped headings at 360", async () => {
		const evidence = [];
		for (const address of [
			"storage/aws-backup/index.html",
			"storage/amazon-efs/index.html",
		]) {
			assert.ok(
				await tab.load(builtAddress("cloudsoup", address), PHONE),
				`${address} opens`,
			);
			const headings = await tab.js(`(${measureHeadingMarks.toString()})()`);
			evidence.push(...headings.map((heading) => ({ address, ...heading })));
		}
		for (const [lines, description] of [
			[1, "a heading that fits alone"],
			[2, "a heading that wraps"],
		]) {
			const sample = evidence.filter((heading) => heading.lines === lines);
			assert.ok(
				sample.length > 0,
				`Cloud Soup shows ${description} with a source row at 360`,
			);
			for (const { address, text, bottom, mark, followsBody } of sample) {
				assert.ok(
					mark >= bottom && followsBody,
					`${address}: ${text} ends with Search the web`,
				);
			}
		}
	});

	it("A17 opens a separate tab on Enter and middle click", async () => {
		const address = builtAddress("cloudballoon", PAGES.cloudballoon[0]);
		const selector = "[data-web-search]";
		for (const gesture of ["Enter", "middle"]) {
			assert.ok(await tab.load(address, DESKTOP));
			const localDestination = new URL(address);
			localDestination.hash = "web-search-" + gesture;
			const point = await tab.js(`(() => {
        const link = document.querySelector(${JSON.stringify(selector)});
        if (link?.tagName !== 'A' || !link.href.startsWith('https:') ||
            link.target !== '_blank' || !link.relList.contains('noopener')) return null;
        // Keep the native navigation and avoid sending a search to a remote service.
        link.href = ${JSON.stringify(localDestination.href)};
        link.focus();
        if (document.activeElement !== link) return null;
        const box = link.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
			assert.ok(point, "the native search anchor receives focus");
			const before = new Set(
				(await tab.send("Target.getTargets")).targetInfos.map(
					(target) => target.targetId,
				),
			);
			if (gesture === "Enter") await tab.key("Enter");
			else
				for (const type of ["mousePressed", "mouseReleased"]) {
					await tab.send("Input.dispatchMouseEvent", {
						type,
						...point,
						button: "middle",
						clickCount: 1,
					});
				}
			let opened;
			for (let attempt = 0; attempt < TAB_POLLS && !opened; attempt++) {
				const { targetInfos } = await tab.send("Target.getTargets");
				opened = targetInfos.find(
					(target) =>
						target.type === "page" &&
						!before.has(target.targetId) &&
						target.url === localDestination.href,
				);
				if (!opened) await sleep(TAB_POLL_MS);
			}
			assert.ok(opened, gesture + " opens the link in a new tab");
			await tab.send("Target.closeTarget", { targetId: opened.targetId });
			assert.equal(await tab.js("location.href"), address);
		}
	});

	it("B1 B7 keeps both Limits paragraphs as plain text", async () => {
		const page = addressPage(tab);
		await page.setViewport({ ...PHONE, mobile: true });
		for (const service of ["aws-backup", "aws-storage-gateway"]) {
			const url = builtAddress(
				"cloudsoup",
				"storage/" + service + "/index.html#" + service + "--limits",
			);
			await page.open(url);
			// The first beta mend (302b1e88) removes inline jumps from the card text.
			const paragraphs = await page.read(
				(id) =>
					[...document.querySelectorAll("#" + id + "--limits .see")].map(
						(row) => [row.textContent.trim(), row.querySelectorAll("a").length],
					),
				service,
			);
			assert.ok(
				paragraphs.length > 0 &&
					paragraphs.every(([text, links]) => text && links === 0),
				service + ": " + JSON.stringify(paragraphs),
			);
		}
	});

	it("L4 L4a B2 B7 keeps independent cells separate in closed and open Sunset entries", async () => {
		const page = addressPage(tab);
		await page.setViewport({ ...DESKTOP, mobile: false });
		const entry = "#infrastructure-composer";
		const selectors = [
			"#s3-glacier-select",
			"#change-manager",
			"#chime-sdk-sip-media-application",
			"#resource-groups-lifecycle-events",
			entry,
		];
		for (const [address, openEntry] of [
			["index.html", null],
			["index.html#since-2025", null],
			[`index.html${entry}`, entry],
		]) {
			const url = builtAddress("cloudsunset", address);
			await page.open(url);
			await page.until(
				() => document.documentElement.classList.contains("is-live"),
				"Sunset did not settle its opening address",
			);
			const rows = await page.read(
				(selectors) =>
					selectors.map((selector) => {
						const row = document.querySelector(selector);
						const head = row.querySelector(".row-head");
						const card = row.querySelector(".card");
						return {
							selector,
							grid: getComputedStyle(head).display,
							open: card.getClientRects().length > 0,
							hasClippedLabel: getComputedStyle(head.querySelector(".vh"))
								.clipPath,
						};
					}),
				selectors,
			);
			assert.ok(
				rows.every(
					(row) => row.grid === "grid" && row.hasClippedLabel === "inset(50%)",
				),
			);
			for (const row of rows)
				assert.equal(
					row.open,
					row.selector === openEntry,
					`${address} ${row.selector}`,
				);
			const observations = await measureVisibility(
				page,
				DESKTOP,
				"#123456",
				tab,
			);
			const context = {
				product: "cloudsunset",
				productUrl: new URL(".", url).href,
				fieldNames: new Set(),
				listValues: new Map(),
			};
			const findings = findVisibilityFindings(observations, context).filter(
				(item) => item.rule === "G18",
			);
			const rowFindings = await page.read(
				(findings, selectors) => {
					const rows = new Set(
						selectors.map((selector) => document.querySelector(selector)),
					);
					return findings.filter((item) =>
						rows.has(document.querySelector(item.selector)?.closest(".row")),
					);
				},
				findings,
				selectors,
			);
			assert.deepEqual(rowFindings, []);
		}
	});

	it("shares one top between the two links of a Balloon verdict at 1440 too", async () => {
		assert.ok(
			await tab.load(
				builtAddress("cloudballoon", PAGES.cloudballoon[0]),
				DESKTOP,
			),
		);
		const tops = await tab.js(`(${groupTops.toString()})(2, ".source-links")`);
		assert.equal(tops.length, 2);
		assert.equal(tops[0], tops[1]);
	});
	it("LS.05 fits the three Snowball Edge citations with 44 px targets at both widths", async () => {
		const page = addressPage(tab);
		const selector = "#snowball-edge .source-link:not([data-web-search])";
		for (const view of VIEWS) {
			assert.ok(
				await tab.load(builtAddress("cloudsunset", PAGES.cloudsunset[0]), view),
			);
			const boxes = await page.read(
				(selector) =>
					[...document.querySelectorAll(selector)].map((link) =>
						link.getBoundingClientRect().toJSON(),
					),
				selector,
			);
			assert.equal(boxes.length, SNOWBALL_LINK_COUNT);
			const rows = new Set(boxes.map((box) => box.top));
			assert.equal(
				rows.size === 1,
				view === DESKTOP,
				`Snowball Edge at ${view.width}`,
			);
			for (const [index, box] of boxes.slice(1).entries()) {
				const previous = boxes[index];
				if (box.top === previous.top) {
					assert.equal(
						Math.round(box.left - previous.right),
						INLINE_CHIP_GAP,
						`Snowball Edge at ${view.width}`,
					);
				}
			}
			const targets = await page.read(
				readSourceTargets,
				selector,
				SOURCE_EDGE_SAMPLE,
			);
			assert.equal(targets.length, SNOWBALL_LINK_COUNT);
			assert.ok(
				targets.every(({ label, hits }) => hits.every((hit) => hit === label)),
				JSON.stringify(targets),
			);
		}
	});
});
