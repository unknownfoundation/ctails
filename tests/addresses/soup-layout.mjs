// Work where a Cloud Soup card lays its blocks, by the columns they stand in, at the desktop and the phone width.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const EFS = "storage/amazon-efs/index.html";
export const GRID_CARDS = [
	"storage/amazon-s3/index.html",
	"compute/aws-lambda/index.html",
	"compute/amazon-ec2/index.html",
];
export const TABLE_WIDTHS = [360, 768, 1024, 1280, 1440];
// a live service of which two parts retire: its notes stand under its head
const RETIRING_CARD = "storage/amazon-s3/index.html";
const USE_COLUMNS = 2;
const SECTION_COLUMNS = 2;
const PHONE_COLUMNS = 1;
// The cards whose section links are measured against the family's: one with many tables, one with deep groups, and a short one.
const _SOURCE_LINK_CARDS = [
	"storage/amazon-s3/index.html",
	"security/aws-cloudhsm/index.html",
	"migration/aws-data-transfer-terminal/index.html",
];
// the cards whose foot is measured, each with a day of the check: a long one, and one with a phone's bar of Previous and
// Next in its reach
const FOOT_CARDS = [
	"storage/aws-backup/index.html",
	"storage/aws-storage-gateway/index.html",
];
const MIN_FOOT_GAP = 24;
// A box edge is measured in fractions of a pixel; a line is not longer than the measure by less than this.
const SUBPIXEL = 1;
const DESKTOP_TYPE_FLOOR = 15;
const PHONE_TYPE_FLOOR = 16;
// A finding names its text by the first characters: enough to find the heading or paragraph, short enough to read.
const TEXT_SAMPLE_LENGTH = 40;

// The page of every card the built product holds, as `<area>/<card>/index.html`: a folder with an index
// page inside a folder with one (the areas), which leaves out the terms and the parts the pages load.
export function cardAddresses(built) {
	const addresses = [];
	for (const area of readdirSync(built, { withFileTypes: true })) {
		if (
			!area.isDirectory() ||
			!existsSync(join(built, area.name, "index.html"))
		)
			continue;
		for (const card of readdirSync(join(built, area.name), {
			withFileTypes: true,
		})) {
			if (
				card.isDirectory() &&
				existsSync(join(built, area.name, card.name, "index.html"))
			) {
				addresses.push(`${area.name}/${card.name}/index.html`);
			}
		}
	}
	return addresses;
}

// The columns a list's blocks stand in: the distinct left edges of the children that take room; null where the list
// is not on the page.
function columnCount(selector) {
	const list = document.querySelector(selector);
	if (!list) return null;
	const lefts = [...list.children]
		.map((child) => child.getBoundingClientRect())
		.filter((box) => box.width > 0 && box.height > 0)
		.map((box) => Math.round(box.left));
	return new Set(lefts).size;
}

// Every line of every paragraph of the card, against the measure at the paragraph's own type size. The function runs in
// the page, so the constants it needs arrive as arguments.
function linesBeyondMeasure(tolerance, sampleLength) {
	const probe = document.createElement("span");
	probe.style.cssText = "display:block;width:var(--measure)";
	const beyond = [];
	let checked = 0;
	for (const paragraph of document.querySelectorAll(".col-main p")) {
		if (!paragraph.getClientRects().length || paragraph.closest(".tframe"))
			continue;
		paragraph.append(probe);
		const measure = probe.getBoundingClientRect().width;
		probe.remove();
		const texts = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			if (!node.data.trim() || node.parentElement.closest(".vh, svg")) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			for (const { width } of range.getClientRects()) {
				checked++;
				if (width > measure + tolerance)
					beyond.push({
						text: node.data.trim().slice(0, sampleLength),
						width,
						measure,
					});
			}
		}
	}
	return { checked, beyond };
}

function smallCardText(floor, sampleLength) {
	const texts = document.createTreeWalker(
		document.querySelector(".soup-svc"),
		NodeFilter.SHOW_TEXT,
	);
	const findings = [];
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		const element = node.parentElement;
		if (
			!node.data.trim() ||
			element.closest(".vh, svg") ||
			!element.getClientRects().length
		)
			continue;
		const size = parseFloat(getComputedStyle(element).fontSize);
		if (size < floor)
			findings.push({ size, text: node.data.trim().slice(0, sampleLength) });
	}
	return findings;
}

// The rightmost edge any text of the card's uses and panels reaches, beside the column's right edge and the desktop
// gutter. A table scrolls in its own frame, so its cells say nothing of how the sections lie; the figures already
// fill the column and so say nothing of the sections either.
function readingReach() {
	const column = document.querySelector(".col-main");
	const probe = document.createElement("span");
	probe.style.cssText = "display:block;width:var(--gutter-wide)";
	column.append(probe);
	const gutter = probe.getBoundingClientRect().width;
	probe.remove();
	let right = 0;
	for (const section of column.querySelectorAll(".use-section, .panel")) {
		const texts = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			if (!node.data.trim() || node.parentElement.closest(".vh, svg, .tframe"))
				continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			for (const rect of range.getClientRects())
				right = Math.max(right, rect.right);
		}
	}
	return { right, edge: column.getBoundingClientRect().right, gutter };
}

// The boxes of the head's blocks; a block the page does not hold is null.
function headBoxes() {
	const box = (selector) => {
		const element = document.querySelector(selector);
		if (!element) return null;
		const { left, right, top, bottom } = element.getBoundingClientRect();
		return { left, right, top, bottom };
	};
	return {
		masthead: box(".svc-head > .masthead"),
		defs: box(".svc-head > .defs"),
		pic: box(".svc-head > .pic"),
		bowl: box(".svc-head > .card-mascot > .bowl"),
		lead: box(".svc-head > .lead"),
	};
}

// The card's name (its h1): the words it splits across lines although they would fit the room its plate leaves it beside
// the icon (a break stands at a space or after a hyphen, and a word longer than that room is the one excuse, named apart),
// and whether anything of the plate reaches past the window. The function runs in the page, so its constants arrive as
// arguments.
function nameBreaks(tolerance) {
	const name = document.querySelector(".svc-head h1");
	const plate = name.closest(".plate");
	const style = getComputedStyle(plate);
	const taken = [...plate.children]
		.filter(
			(child) => child !== name && child.getBoundingClientRect().width > 0,
		)
		.reduce(
			(sum, child) =>
				sum +
				child.getBoundingClientRect().width +
				Number.parseFloat(style.columnGap),
			0,
		);
	const available =
		plate.getBoundingClientRect().width -
		Number.parseFloat(style.paddingLeft) -
		Number.parseFloat(style.paddingRight) -
		taken;
	const probe = document.createElement("span");
	probe.style.cssText =
		"position:absolute;visibility:hidden;white-space:nowrap";
	name.append(probe);
	const broken = [];
	const excused = [];
	const texts = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		if (
			!node.data.trim() ||
			node.parentElement.closest(".vh, svg") ||
			probe.contains(node)
		)
			continue;
		for (const word of node.data.matchAll(/[^\s-]+/g)) {
			const range = document.createRange();
			range.setStart(node, word.index);
			range.setEnd(node, word.index + word[0].length);
			if (
				new Set([...range.getClientRects()].map((box) => Math.round(box.top)))
					.size < 2
			)
				continue;
			probe.textContent = word[0];
			(probe.getBoundingClientRect().width > available + tolerance
				? excused
				: broken
			).push(word[0]);
		}
	}
	probe.remove();
	const overflows =
		document.documentElement.scrollWidth > innerWidth ||
		name.getBoundingClientRect().right >
			plate.getBoundingClientRect().right + tolerance;
	return { broken, excused, overflows };
}

// The boxes of the name's plate and of the retirement note of the head; a block the page does not hold is null.
function plateAndNoteBoxes() {
	const box = (selector) => {
		const element = document.querySelector(selector);
		if (!element) return null;
		const { left, right, top, bottom } = element.getBoundingClientRect();
		return { left, right, top, bottom };
	};
	return {
		plate: box(".svc-head > .masthead .plate"),
		note: box(".col-main .retire"),
	};
}

// The one setting that holds options: where its words and its options lie against each other.
function settingBoxes() {
	const setting = document.querySelector(
		".settings > .setting:only-child:has(.opts)",
	);
	if (!setting) return null;
	const box = (element) => {
		const { left, right, top, bottom } = element.getBoundingClientRect();
		return { left, right, top, bottom };
	};
	return {
		words: box(setting.querySelector(".set-name")),
		options: box(setting.querySelector(".opts")),
	};
}

// How the foot of a card stands: the gap between two sections, the gaps from the last section to the day of the check,
// and the gap from the last of the card to the foot (the bar of Previous and Next, where the page draws it, is part of
// the card). The function runs in the page.
function footGaps() {
	const box = (element) => element?.getBoundingClientRect();
	const panels = [...document.querySelectorAll(".col-main > .panel")];
	const section =
		box(panels[1].querySelector(".kind-head")).top - box(panels[0]).bottom;
	const sources = document.querySelector(".col-main > .source-list");
	const bar = box(document.querySelector(".soup-bar"));
	const last = bar && bar.height > 0 ? bar : box(sources);
	return {
		section,
		sourcesLast: sources === sources?.parentElement.lastElementChild,
		toFoot: box(document.querySelector(".ft")).top - last.bottom,
	};
}

export function comparisonMeasurements() {
	const tolerance = 1;
	const fragments = (element) => {
		const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const boxes = [];
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			if (!node.data.trim() || node.parentElement.closest(".vh, svg")) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			boxes.push(...range.getClientRects());
		}
		return boxes.filter((box) => box.width && box.height);
	};
	const outside = (boxes, bounds) =>
		boxes.some(
			(box) =>
				box.left < bounds.left - tolerance ||
				box.right > bounds.right + tolerance ||
				box.top < bounds.top - tolerance ||
				box.bottom > bounds.bottom + tolerance,
		);
	const covered = (cell, bounds) =>
		fragments(cell).some((box) => {
			const left = Math.max(box.left, bounds.left);
			const right = Math.min(box.right, bounds.right);
			const y = box.top + box.height / 2;
			if (right - left <= tolerance || y < 0 || y >= innerHeight) return false;
			return !cell.contains(document.elementFromPoint((left + right) / 2, y));
		});
	return [...document.querySelectorAll("table.cmp")].map((table) => {
		const frame = table.closest(".tframe");
		const originalTop = scrollY;
		const style = getComputedStyle(frame);
		const stacked = getComputedStyle(table.tHead).position === "absolute";
		const headingCells = [...table.tHead.rows[0].cells].slice(1);
		const heads = stacked ? [] : headingCells.map((cell) => fragments(cell));
		const cellBoxes = [...table.querySelectorAll("tbody .ty-row > *")].map(
			(cell) => [cell, fragments(cell)],
		);
		const overflows = frame.scrollWidth > frame.clientWidth + tolerance;
		// The difference includes the frame's borders. Only the remaining height can belong to a scrollbar.
		const paintedRail =
			frame.offsetHeight -
			frame.clientHeight -
			parseFloat(style.borderTopWidth) -
			parseFloat(style.borderBottomWidth);
		// The test browser runs with its scrollbars hidden, so a rail never takes layout height there. The rail the page
		// reserves is then the height its own scrollbar style gives a frame whose sideways overflow is set to scroll.
		const styledRail =
			style.overflowX === "scroll"
				? parseFloat(getComputedStyle(frame, "::-webkit-scrollbar").height) || 0
				: 0;
		const railHeight = Math.max(paintedRail, styledRail);
		const hasRail = railHeight > tolerance;
		const labelled = Boolean(
			document
				.getElementById(frame.getAttribute("aria-labelledby"))
				?.textContent.trim(),
		);
		const legacyCue =
			frame.classList.contains("scrolls") &&
			getComputedStyle(frame, "::before").content !== "none";
		const oldCue = frame.hasAttribute("data-scroll-cue") || legacyCue;
		const cue =
			overflows && hasRail && ["auto", "scroll"].includes(style.overflowX);
		const initialScroll = frame.scrollLeft;
		if (overflows)
			frame.scrollIntoView({
				block: "start",
				inline: "nearest",
				behavior: "instant",
			});
		frame.scrollLeft = frame.scrollWidth;
		const endScroll = frame.scrollLeft;
		const scrolledHeadsOutside =
			!stacked &&
			headingCells.some((cell) =>
				outside(fragments(cell), cell.getBoundingClientRect()),
			);
		const scrolledHeadsCovered =
			overflows &&
			headingCells.some((cell) => covered(cell, frame.getBoundingClientRect()));
		frame.scrollLeft = initialScroll;
		if (overflows) scrollTo({ top: originalTop, behavior: "instant" });
		return {
			name: document
				.getElementById(frame.getAttribute("aria-labelledby"))
				?.textContent.trim(),
			stacked,
			overflows,
			oldCue,
			legacyCue,
			cue,
			railHeight,
			hasRail,
			labelled,
			keyboard: frame.tabIndex === 0,
			endScroll,
			maxHeadLines: Math.max(
				0,
				...heads.map(
					(boxes) => new Set(boxes.map((box) => Math.round(box.top))).size,
				),
			),
			headsOutside: heads.some((boxes, index) =>
				outside(boxes, headingCells[index].getBoundingClientRect()),
			),
			scrolledHeadsOutside,
			scrolledHeadsCovered,
			cellsOutside: cellBoxes.some(([cell, boxes]) =>
				outside(boxes, cell.getBoundingClientRect()),
			),
			pageOverflow:
				document.documentElement.scrollWidth > innerWidth + tolerance,
			missingLabels:
				stacked &&
				[...table.querySelectorAll(".ty-row td")].some(
					(cell) =>
						!cell.dataset.heading ||
						getComputedStyle(cell, "::before").content === "none",
				),
			loneIcon: [...table.querySelectorAll(".ty-row th :is(svg, .out)")].some(
				(icon) =>
					!fragments(icon.closest("th")).some(
						(box) =>
							box.top < icon.getBoundingClientRect().bottom &&
							box.bottom > icon.getBoundingClientRect().top,
					),
			),
			bars: table.querySelectorAll(".track, .fill").length,
			conditions: table.querySelectorAll(".cond").length,
			misplacedCondition: [...table.querySelectorAll(".cond")].some(
				(condition) => {
					const bounds = condition.getBoundingClientRect();
					const previous =
						condition.previousElementSibling?.getBoundingClientRect();
					return !previous || bounds.top < previous.bottom - tolerance;
				},
			),
		};
	});
}

export function cardGridMeasurements() {
	const box = (element) => element.getBoundingClientRect();
	const count = (element) =>
		getComputedStyle(element).gridTemplateColumns.split(" ").length;
	const first = (element) => {
		const range = document.createRange();
		range.selectNodeContents(element);
		return [...range.getClientRects()].find((rect) => rect.height && rect.width)
			?.top;
	};
	const sections = [...document.querySelectorAll(".col-main .sec")];
	const panels = [...document.querySelectorAll(".col-main > .panel")];
	const groups = [
		...document.querySelectorAll(".col-main [data-wide-columns]:not(.tframe)"),
	];
	const misaligned = [];
	for (const group of groups.filter((group) => count(group) === 2)) {
		const items = [...group.children];
		for (let index = 0; index + 1 < items.length; index += 2) {
			const [left, right] = items.slice(index, index + 2);
			if (Math.abs(box(left).top - box(right).top) > 1)
				misaligned.push(group.className + " row " + index);
			const selectors = group.matches(".uses, .elses")
				? [".sit, .nb-n"]
				: [".pair-nm, .set-name, h3", ".dflt, .ours"];
			for (const selector of selectors) {
				const firstLines = [left, right]
					.map((item) => item.querySelector(selector))
					.filter(Boolean)
					.map(first);
				if (
					firstLines.length === 2 &&
					Math.abs(firstLines[0] - firstLines[1]) > 1
				)
					misaligned.push(group.className + " " + selector);
			}
		}
	}
	const close = (a, b) => Math.abs(a - b) <= 1;
	return {
		panels: panels.map((panel) => count(panel)),
		grids: groups.map((group) => ({
			items: group.children.length,
			actual: count(group),
			nested: Boolean(group.closest(".component-sections")),
		})),
		misaligned,
		sectionGaps: panels.flatMap((panel) => {
			const sections = [...panel.querySelectorAll(":scope > .sec")];
			const limit = parseFloat(getComputedStyle(panel).rowGap);
			return sections.slice(1).flatMap((section, index) => {
				const previous = box(sections[index]);
				const next = box(section);
				const sameTrack = close(previous.left, next.left);
				const gap = next.top - previous.bottom;
				return sameTrack &&
					gap >= 0 &&
					sections
						.slice(0, index + 1)
						.every((other) => box(other).bottom <= previous.bottom + 1)
					? [{ gap, limit, next: section.id }]
					: [];
			});
		}),
		underDefault: [...document.querySelectorAll(".setting .dflt")].map(
			(defaultLine) => {
				const paragraph = defaultLine
					.closest(".setting")
					.querySelector(".ours");
				return (
					!paragraph ||
					getComputedStyle(defaultLine).lineHeight ===
						getComputedStyle(paragraph).lineHeight
				);
			},
		),
		options: [...document.querySelectorAll(".setting .opts")].map((options) => {
			const item = options.closest(".setting");
			return (
				getComputedStyle(item).columnCount === "auto" &&
				box(options).top >= box(item.querySelector(".set-name")).bottom &&
				box(options).right <= box(item).right + 1 &&
				box(options.firstElementChild).left > box(item).left
			);
		}),
		fullTables: sections
			.filter((section) => section.querySelector(":scope > .tframe"))
			.map((section) =>
				close(box(section).width, box(section.parentElement).width),
			),
		bodySize: parseFloat(
			getComputedStyle(document.querySelector(".col-main")).fontSize,
		),
		tabSize: parseFloat(
			getComputedStyle(document.querySelector(".marks a")).fontSize,
		),
		titleSize: parseFloat(
			getComputedStyle(document.querySelector(".svc-head h1")).fontSize,
		),
	};
}

export function soupLayoutCases({ page, visit, viewport, cards }) {
	const columns = async (address, selector) => {
		await visit(address);
		const count = await page.read(columnCount, selector);
		assert.notEqual(count, null, selector + " is not on " + address);
		return count;
	};
	const footCase = {
		name: "A card ends in its list of sources",
		async run() {
			for (const address of FOOT_CARDS) {
				await visit(address);
				const { section, sourcesLast, toFoot } = await page.read(footGaps);
				assert.ok(sourcesLast, address);
				assert.ok(
					section > 0,
					address + ": no gap between two sections was measured",
				);
				assert.ok(
					toFoot >= MIN_FOOT_GAP,
					address + ": the card and its footer stand only " + toFoot + " apart",
				);
			}
		},
	};
	const noteCase = {
		name: "The retirement note of a card stands below the name’s plate",
		async run() {
			await visit(RETIRING_CARD);
			const { plate, note } = await page.read(plateAndNoteBoxes);
			assert.ok(plate && note, "the plate or the note is not in the head");
			assert.ok(
				note.top >= plate.bottom - SUBPIXEL,
				"the note stands at " +
					note.top +
					", above the plate’s foot at " +
					plate.bottom,
			);
		},
	};
	if (viewport === "desktop")
		return [
			{
				name: "A card at 1440 lays its uses in two columns",
				async run() {
					assert.equal(await columns(EFS, ".use-section > .uses"), USE_COLUMNS);
				},
			},
			{
				name: "A card at 1440 lays the sections of a panel in two columns",
				async run() {
					await visit(EFS);
					const { panels } = await page.read(cardGridMeasurements);
					assert.ok(
						panels.length > 0 &&
							panels.every((count) => count === SECTION_COLUMNS),
					);
				},
			},
			{
				name: "The head of a card at 1440 stands the name, the meaning and the lead in one column and the picture in the next",
				async run() {
					await visit(EFS);
					const { masthead, defs, pic, bowl } = await page.read(headBoxes);
					assert.ok(pic, "The lead is not in the head");
					assert.ok(
						pic.right <= bowl.left + SUBPIXEL,
						"The lead is not left of the picture",
					);
					assert.ok(
						pic.top >= defs.bottom - SUBPIXEL,
						"The lead is not under the meaning",
					);
					assert.ok(
						bowl.top <= masthead.top + SUBPIXEL,
						"The picture does not begin with the name",
					);
				},
			},
			{
				name: "A setting that holds options at 1440 keeps them indented under its words",
				async run() {
					await visit(EFS);
					const { words, options } = await page.read(settingBoxes);
					assert.ok(
						options.top >= words.bottom - SUBPIXEL &&
							options.right <= words.right + SUBPIXEL,
						"The options spill into a second column",
					);
				},
			},
			{
				name: "The prose of every card at 1440 stays within the reading size and measure",
				async run() {
					assert.ok(cards.length > 0, "The built product holds no card");
					const beyondByCard = [];
					for (const address of cards) {
						await visit(address);
						const { checked, beyond } = await page.read(
							linesBeyondMeasure,
							SUBPIXEL,
							TEXT_SAMPLE_LENGTH,
						);
						const small = await page.read(
							smallCardText,
							DESKTOP_TYPE_FLOOR,
							TEXT_SAMPLE_LENGTH,
						);
						assert.ok(checked > 0, "No line was measured on " + address);
						if (beyond.length || small.length)
							beyondByCard.push({ address, beyond, small });
					}
					assert.deepEqual(beyondByCard, []);
				},
			},
			{
				name: "The reading of a card at 1440 reaches the column’s right edge within the gutter",
				async run() {
					await visit(EFS);
					const { right, edge, gutter } = await page.read(readingReach);
					assert.ok(
						right >= edge - gutter,
						"The reading ends " +
							(edge - right) +
							"px from the edge, more than the gutter of " +
							gutter +
							"px",
					);
				},
			},
			footCase,
			noteCase,
		];
	return [
		footCase,
		noteCase,
		{
			name: "R6 Every card at 360 keeps its reading size and breaks its name only at a space or hyphen",
			async run() {
				assert.ok(cards.length > 0, "The built product holds no card");
				const faults = [];
				for (const address of cards) {
					await visit(address);
					const { broken, excused, overflows } = await page.read(
						nameBreaks,
						SUBPIXEL,
					);
					const small = await page.read(
						smallCardText,
						PHONE_TYPE_FLOOR,
						TEXT_SAMPLE_LENGTH,
					);
					if (broken.length || excused.length || overflows || small.length)
						faults.push({ address, broken, excused, overflows, small });
				}
				assert.deepEqual(faults, [], JSON.stringify(faults));
			},
		},
		{
			name: "A card at 360 is one column: its head, uses and sections stand under each other",
			async run() {
				for (const selector of [
					".svc-head",
					".use-section > .uses",
					'.panel[data-kind="rules"]',
					'.panel[data-kind="parts"]',
				]) {
					assert.equal(await columns(EFS, selector), PHONE_COLUMNS, selector);
				}
			},
		},
	];
}
