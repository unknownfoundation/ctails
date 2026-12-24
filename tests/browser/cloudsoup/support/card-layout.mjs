// Work where a Cloud Soup card lays its blocks, by the columns they stand in, at the desktop and the phone width.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
	elementBoxes,
	headSelectors,
	plateAndNoteSelectors,
} from "../../shared/support/addresses/element-boxes.mjs";
import { comparisonMeasurements } from "./comparison-table-measurements.mjs";
import {
	linesBeyondMeasure,
	smallCardText,
	readingReach,
	nameBreaks,
	settingBoxes,
	footGaps,
} from "./card-reading-measurements.mjs";

const prepareCardsAtPlan = ({ built, visit, page }) => {
	const cardsAtPlan = process.env.CTALES_PLAYWRIGHT
		? undefined
		: cardAddresses(built);
	const builtCards = () => cardsAtPlan ?? cardAddresses(built);
	const columns = async (address, selector) => {
		await visit(address);
		const count = await page.read(columnCount, selector);
		assert.notEqual(count, null, `${selector} is not on ${address}`);
		return count;
	};
	const footCase = {
		name: "A card leaves room above its footer",
		async run() {
			for (const address of FOOT_CARDS) {
				await visit(address);
				const { section, toFoot } = await page.read(footGaps);
				assert.ok(
					section > 0,
					`${address}: no gap between two sections was measured`,
				);
				assert.ok(
					toFoot >= MIN_FOOT_GAP,
					`${address}: the card and its footer stand only ${toFoot} apart`,
				);
			}
		},
	};
	const noteCase = {
		name: "The retirement note of a card stands below the name’s plate",
		async run() {
			await visit(RETIRING_CARD);
			const { plate, note } = await page.read(
				elementBoxes,
				plateAndNoteSelectors,
			);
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
	return { builtCards, columns, footCase, noteCase };
};

const buildCardLaysUsesTwoColumnsCases = ({
	columns,
	visit,
	page,
	builtCards,
	footCase,
	noteCase,
}) => [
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
				panels.length > 0 && panels.every((count) => count === SECTION_COLUMNS),
			);
		},
	},
	{
		name: "The head of a card at 1440 stands the name, the meaning and the lead in one column and the picture in the next",
		async run() {
			await visit(EFS);
			const { masthead, defs, pic, bowl } = await page.read(
				elementBoxes,
				headSelectors,
			);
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
			const cards = builtCards();
			assert.ok(cards.length > 0, "The built product holds no card");
			const beyondByCard = [];
			for (const address of cards) {
				await visit(address);
				const { checked, beyond } = await page.read(
					linesBeyondMeasure,
					textBoxes,
					{ tolerance: SUBPIXEL, sampleLength: TEXT_SAMPLE_LENGTH },
				);
				const small = await page.read(
					smallCardText,
					DESKTOP_TYPE_FLOOR,
					TEXT_SAMPLE_LENGTH,
				);
				assert.ok(checked > 0, `No line was measured on ${address}`);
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
export const cardAddresses = (built) => {
	const addresses = [];
	for (const area of readdirSync(built, { withFileTypes: true })) {
		if (
			!(area.isDirectory() && existsSync(join(built, area.name, "index.html")))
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
};

// The columns a list's blocks stand in: the distinct left edges of the children that take room; null where the list
// is not on the page.
const columnCount = (selector) => {
	const list = document.querySelector(selector);
	if (!list) return null;
	const lefts = [...list.children]
		.map((child) => child.getBoundingClientRect())
		.filter((box) => box.width > 0 && box.height > 0)
		.map((box) => Math.round(box.left));
	return new Set(lefts).size;
};

const textBoxes = (element, skip) => {
	const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	const fragments = [];
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		if (!node.data.trim() || node.parentElement.closest(skip)) continue;
		const range = document.createRange();
		range.selectNodeContents(node);
		fragments.push({
			text: node.data.trim(),
			boxes: [...range.getClientRects()],
		});
	}
	return fragments;
};

export const readComparisonMeasurements = (page) =>
	page.read(comparisonMeasurements, textBoxes);

export const cardGridMeasurements = () => {
	const box = (element) => element.getBoundingClientRect();
	const count = (element) =>
		getComputedStyle(element).gridTemplateColumns.split(" ").length;
	const first = (element) => {
		const range = document.createRange();
		range.selectNodeContents(element);
		return [...range.getClientRects()].find((rect) => rect.height && rect.width)
			?.top;
	};
	const sections = [...document.querySelectorAll(".column-main .section")];
	const panels = [...document.querySelectorAll(".column-main > .panel")];
	const groups = [
		...document.querySelectorAll(
			".column-main [data-wide-columns]:not(.table-frame)",
		),
	];
	const misaligned = [];
	for (const group of groups.filter(
		(matchedGroup) => count(matchedGroup) === 2,
	)) {
		const items = [...group.children];
		for (let index = 0; index + 1 < items.length; index += 2) {
			const [left, right] = items.slice(index, index + 2);
			if (Math.abs(box(left).top - box(right).top) > 1)
				misaligned.push(`${group.className} row ${index}`);
			const selectors = group.matches(".uses, .elses")
				? [".situation, .nb-n"]
				: [".pair-name, .set-name, h3", ".default, .ours"];
			for (const selector of selectors) {
				const firstLines = [left, right]
					.map((item) => item.querySelector(selector))
					.filter(Boolean)
					.map(first);
				if (
					firstLines.length === 2 &&
					Math.abs(firstLines[0] - firstLines[1]) > 1
				)
					misaligned.push(`${group.className} ${selector}`);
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
			const panelSections = [...panel.querySelectorAll(":scope > .section")];
			const limit = parseFloat(getComputedStyle(panel).rowGap);
			return panelSections.slice(1).flatMap((section, index) => {
				const previous = box(panelSections[index]);
				const next = box(section);
				const sameTrack = close(previous.left, next.left);
				const gap = next.top - previous.bottom;
				return sameTrack &&
					gap >= 0 &&
					panelSections
						.slice(0, index + 1)
						.every((other) => box(other).bottom <= previous.bottom + 1)
					? [{ gap, limit, next: section.id }]
					: [];
			});
		}),
		underDefault: [...document.querySelectorAll(".setting .default")].map(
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
		options: [...document.querySelectorAll(".setting .options")].map(
			(options) => {
				const item = options.closest(".setting");
				return (
					getComputedStyle(item).columnCount === "auto" &&
					box(options).top >= box(item.querySelector(".set-name")).bottom &&
					box(options).right <= box(item).right + 1 &&
					box(options.firstElementChild).left > box(item).left
				);
			},
		),
		fullTables: sections
			.filter((section) => section.querySelector(":scope > .table-frame"))
			.map((section) =>
				close(box(section).width, box(section.parentElement).width),
			),
		bodySize: parseFloat(
			getComputedStyle(document.querySelector(".column-main")).fontSize,
		),
		tabSize: parseFloat(
			getComputedStyle(document.querySelector(".marks a")).fontSize,
		),
		titleSize: parseFloat(
			getComputedStyle(document.querySelector(".service-head h1")).fontSize,
		),
	};
};

export const soupLayoutCases = ({ page, visit, viewport, built }) => {
	const { builtCards, columns, footCase, noteCase } = prepareCardsAtPlan({
		built,
		visit,
		page,
	});
	if (viewport === "desktop")
		return [
			...buildCardLaysUsesTwoColumnsCases({
				columns,
				visit,
				page,
				builtCards,
				footCase,
				noteCase,
			}),
		];
	return [
		footCase,
		noteCase,
		{
			name: "Every card at 360 keeps its reading size and breaks its name only at a space or hyphen",
			async run() {
				const cards = builtCards();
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
					".service-head",
					".use-section > .uses",
					'.panel[data-kind="rules"]',
					'.panel[data-kind="parts"]',
				]) {
					assert.equal(await columns(EFS, selector), PHONE_COLUMNS, selector);
				}
			},
		},
	];
};
