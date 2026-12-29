// Each game's rules are a page of their own, reached by a "Rules" link from the catalogue, the table's tools and the pause.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { forestIndex, forestOrigin } from "../support/table-page.mjs";
import { registerRulesContentAndLinksCases } from "./register-rules-content-and-links-cases.mjs";
import { registerRulesReturnCases } from "./register-rules-return-cases.mjs";

const GAMES = [
	{
		game: "last-card",
		title: "Last card",
		table: "?screen=table&game=last-card&state=your-turn",
		paused: "?screen=table&game=last-card&state=question&pause=pressed",
		goal: "Empty your hand to win.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace", "Jokers"],
		dealsSix: true,
	},
	{
		game: "ladder",
		title: "Ladder",
		table: "?screen=table&game=ladder&state=your-turn",
		paused: "?screen=table&game=ladder&state=question&pause=pressed",
		goal: "Reach the top to win.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace"],
		dealsSix: true,
	},
	{
		game: "collect",
		title: "Collect",
		table: "?screen=table&game=collect&state=your-turn",
		paused: "?screen=table&game=collect&state=question&pause=pressed",
		goal: "Fill the 4 places on your list.",
		cardRows: ["2 to 10", "Jack", "Queen", "King", "Ace", "Jokers"],
		dealsSix: true,
	},
	{
		game: "flash",
		title: "Flash cards",
		table: "?screen=table&game=flash&state=your-turn&seats=4",
		paused: "?screen=table&game=flash&state=question&pause=pressed",
		goal: "Finish with the most points.",
		cardRows: ["100 points", "200 points", "300 points", "300 points"],
		dealsSix: false,
	},
];

const SECTION_HEADINGS = ["The game", "A turn", "The end"];

const SIX_CARDS = /\b6 cards\b/;

const COLLECT_RIGHT = "right swaps it for the deck's top card";

const COLLECT_MISS =
	"Wrong or late keeps your card and burns the deck's top card";

const REMOVED_COLLECT_WORDS =
	/\b(take|taking|pay|paying|exchange|neighbour)\b/i;

const LADDER_FALLBACK =
	"No simple question free? A number card takes a harder question. It still moves you 1 rung.";

const WIDTHS = [360, 1440];

const TYPE_SIZE = { 360: "16px", 1440: "18px" };

const height = (width) => (width === 360 ? 740 : 900);

const waitForRulesReturn = async (page, expression, expected) => {
	for (let attempt = 0; attempt < 160; attempt++) {
		if (await page.js(expression, { navigating: true })) return;
		await sleep(30);
	}
	const found = await page.js(`({
    address:location.href, screen:document.querySelector('main')?.dataset.screen,
    cover:document.querySelector('#table')?.dataset.cover,
    setup:document.querySelector('#set')?.open
  })`);
	assert.fail(`${expected}: ${JSON.stringify(found)}`);
};

const pressVisible = async (page, selector) => {
	const control = `document.querySelector(${JSON.stringify(selector)})`;
	await waitForRulesReturn(
		page,
		`Boolean((${control})?.checkVisibility() && !(${control}).disabled)`,
		selector,
	);
	assert.ok(await page.press(control), selector);
};

const observeRulesPage = () => {
	const sheet = [...document.querySelectorAll(".rules-page .rules-body")].find(
		(body) => body.checkVisibility(),
	);
	const head = document.querySelector(".sheet-head");
	const rect = (element) => element.getBoundingClientRect();
	const sections = [...sheet.querySelectorAll(".rules-sections > section")];
	const rows = [...sheet.querySelectorAll(".rules-sections li")];
	const cards = document.querySelector(".game-cards");
	const cardRows = [
		...cards.querySelectorAll(":scope > .card-rows > .card-row"),
	];
	const marginFirst = (row) => {
		const picture = row.querySelector(".rule-picture");
		const text = row.querySelector(".rule-copy");
		return picture
			? picture.matches("[aria-hidden=true]") &&
					Boolean(text) &&
					rect(picture).right <= rect(text).left &&
					rect(picture).top < rect(text).bottom
			: Boolean(text) &&
					rect(text).left === rect(row).left &&
					getComputedStyle(row).display.includes("list-item");
	};
	const paint = document.createElement("span");
	paint.style.color = "var(--green-dark)";
	sheet.append(paint);
	const leafGreen = getComputedStyle(paint).color;
	paint.remove();
	const titleWords = document.createRange();
	const title = head.querySelector("h1");
	titleWords.selectNodeContents(title);
	paint.style.color = "var(--tool)";
	head.append(paint);
	const green = getComputedStyle(paint).color;
	paint.remove();
	const links = [...head.querySelectorAll("a")].map((link) => {
		return {
			text: link.textContent.trim(),
			href: link.getAttribute("href"),
			beside:
				rect(link).left >= rect(title).right &&
				rect(link).top < rect(title).bottom &&
				rect(link).bottom > rect(title).top,
			green: getComputedStyle(link.firstElementChild).backgroundColor === green,
		};
	});
	return {
		title: title.textContent.trim(),
		titleLines: titleWords.getClientRects().length,
		mastheads: document.querySelectorAll("main .masthead-block").length,
		links,
		windows: document.querySelectorAll(
			"dialog, #rules, [data-rules], .r-play, .r-close",
		).length,
		headings: sections.map((section) =>
			section.querySelector("h3").textContent.trim(),
		),
		lead: sheet.querySelector(".rules-lead")?.textContent,
		columns: new Set(sections.map((section) => rect(section).left)).size,
		lists: sections.every(
			(section) =>
				section.querySelector(":scope > ul") && !section.querySelector("ol"),
		),
		rows: rows.length,
		picturesFirst: rows.every(marginFirst),
		picturesBare: [
			...sheet.querySelectorAll(
				".rule-picture, .rule-deck-example, .rule-rank-marks, .rule-corner-example",
			),
		].every(
			(picture) =>
				getComputedStyle(picture).backgroundColor === "rgba(0, 0, 0, 0)" &&
				getComputedStyle(picture).boxShadow === "none",
		),
		type: [...new Set(rows.map((row) => getComputedStyle(row).fontSize))],
		words: rows.map((row) =>
			(row.querySelector(".rule-copy") ?? row).textContent.trim(),
		),
		drawings: [...sheet.querySelectorAll(".rule-picture svg > use")].map(
			(use) => [
				use.getAttribute("href"),
				Boolean(document.querySelector(use.getAttribute("href"))),
			],
		),
		markers: [
			...new Set(
				rows
					.filter((row) => !row.querySelector(".rule-picture"))
					.map((row) => getComputedStyle(row, "::marker").color),
			),
		],
		leafGreen,
		cardsHeading: cards.querySelector("h2").textContent.trim(),
		cardRows: cardRows.map((row) =>
			row.querySelector(".row-label").textContent.trim(),
		),
		cardLines: cardRows.map((row) =>
			row.querySelector(".row-line").textContent.trim(),
		),
		cardRowTops: cardRows.map((row) => rect(row).top),
		cardFaces: cardRows.map(
			(row) => row.querySelectorAll(".row-faces .card").length,
		),
	};
};

test.describe("Cloud Forest rules pages", () => {
	const previewSession = { page: undefined };
	openTablePreview((preview) => {
		previewSession.page = preview;
	});

	const registerWidthCases = ({ width }) => {
		const readings = new Map();
		test.beforeAll(async () => {
			for (const { game } of GAMES) {
				assert.ok(
					await previewSession.page.load(
						new URL(`rules-${game}.html`, forestIndex).href,
						{
							width,
							height: height(width),
							wait: 300,
							origin: forestOrigin,
						},
					),
					game,
				);
				readings.set(
					game,
					await previewSession.page.js(`(${observeRulesPage})()`),
				);
				assert.deepEqual(previewSession.page.errors(), [], game);
			}
		});

		registerRulesContentAndLinksCases({
			games: GAMES,
			readings,
			sectionHeadings: SECTION_HEADINGS,
			typeSize: TYPE_SIZE,
			width,
			sixCards: SIX_CARDS,
			collectRight: COLLECT_RIGHT,
			collectMiss: COLLECT_MISS,
			removedCollectWords: REMOVED_COLLECT_WORDS,
			ladderFallback: LADDER_FALLBACK,
			height,
			liveBindings: previewSession,
		});

		registerRulesReturnCases({
			width,
			height,
			pressVisible,
			waitForRulesReturn,
			liveBindings: previewSession,
		});
	};
	for (const width of WIDTHS) {
		test.describe(`${width} px`, () => registerWidthCases({ width }));
	}
});
