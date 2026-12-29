import assert from "node:assert/strict";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";
import { readFixtureSourceRecord } from "../../../../scripts/shared/testing/roots.mjs";
import { forest } from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { registerForestCardSurfaces } from "../../shared/support/remaining-family-observations.mjs";
import { openTable } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";

const NON_WHITESPACE_PATTERN = /\S/;

readPageInputs();

const WIDTHS = [360, 1440];

// a table of each game with its cards on show
const AREA_TABLES = [
	["Last card", "?screen=table&game=last-card&state=your-turn"],
	["Ladder", "?screen=table&game=ladder&state=your-turn"],
	["Flash", "?screen=table&game=flash&state=your-turn"],
];

const SERVICE_TABLE = "?screen=table&game=collect&state=your-turn";

const BARE_MARK = "?";

// run in the page: for every card drawn on the table, its record, its caption's words, whether the caption holds an icon or a service's
// name, and the accessible name of the control that carries it
const readCards = () => {
	return [...document.querySelectorAll("#table .card")]
		.filter((card) => card.checkVisibility())
		.map((card) => {
			const caption = card.querySelector(".caption");
			const icons = [...(caption?.querySelectorAll("img, .letter-tile") ?? [])];
			return {
				id: card.dataset.id,
				captions: card.querySelectorAll(".caption").length,
				text: caption?.textContent.trim() ?? null,
				icons: icons.length,
				paintedIcons: icons.filter((icon) => icon.checkVisibility()).length,
				serviceNames: caption?.querySelectorAll(".service-name").length ?? 0,
				name:
					card.closest("button")?.getAttribute("aria-label") ??
					card.getAttribute("aria-label"),
				serviceCaption: caption?.getAttribute("data-caption") ?? null,
				area:
					caption?.dataset.field?.match(
						/^cloudsoup\/index\.json#areas\[id=([^\]]+)\]\.name$/,
					)?.[1] ?? null,
			};
		});
};

let page;

test.describe("The caption of a card on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createNamesAreaCardNoServiceIconCase =
		({ query, width, game }) =>
		async () => {
			await openTable({ page, query, width });
			const cards = await page.js(`(${readCards})()`);
			assert.ok(cards.length > 0, `${game} shows cards`);
			for (const card of cards) {
				assert.equal(card.captions, 1, card.id);
				assert.ok(
					Object.hasOwn(forest.areaNames, card.area),
					`${card.id} names a published area`,
				);
				assert.equal(card.text, forest.areaNames[card.area], card.id);
				assert.equal(
					card.icons + card.serviceNames,
					0,
					`${card.id} shows a service`,
				);
				assert.notEqual(card.text, BARE_MARK, card.id);
				if (card.name)
					assert.ok(
						card.name.includes(card.text),
						card.id +
							' is named "' +
							card.name +
							'" but shows "' +
							card.text +
							'"',
					);
			}
		};
	const createShowsOneServiceIconAccessibleNameCase =
		({ width }) =>
		async () => {
			await openTable({ page, query: SERVICE_TABLE, width });
			const cards = await page.js(`(${readCards})()`);
			assert.ok(cards.length > 0);
			for (const card of cards) {
				assert.equal(card.captions, 1, card.id);
				assert.equal(card.serviceCaption, "service", card.id);
				assert.equal(card.serviceNames, 0, card.id);
				assert.equal(card.icons, 1, card.id);
				assert.equal(card.paintedIcons, 1, card.id);
				assert.equal(card.text, "", card.id);
				assert.match(card.name, NON_WHITESPACE_PATTERN, card.id);
			}
		};
	for (const width of WIDTHS) {
		for (const [game, query] of AREA_TABLES) {
			test(
				"names the area on every card of " +
					game +
					", and no service, icon or bare mark, at " +
					width,
				createNamesAreaCardNoServiceIconCase({ query, width, game }),
			);
		}
		test(
			"shows one service icon with an accessible name on the opening cards of Collect at " +
				width,
			createShowsOneServiceIconAccessibleNameCase({ width }),
		);
	}
});

if (process.env.CTALES_PLAYWRIGHT) registerForestCardSurfaces();

// Usage:
// A card's text grows with the card: the corner, the kind's label and the caption are sized from the card's width, in one place, so
// the larger step reads larger; at the smallest step a game uses no text of a card is under 12 px, and the corner's height reads larger
// than the words; the corner is one step above the words, so its sign may stand shorter than a word's letters.
const LEAST_WORD = 12;

const ROUNDING = 0.6;

// the share of the card's width the words take and the corner's times the words, as the tokens hold them
const tokens = readFixtureSourceRecord(
	"src/cloudforest/features/table/views/table.tokens.mjs",
);

const tokenValue = (name) => {
	const found = JSON.stringify(tokens).match(
		new RegExp(`"name":"${name}","\\$value":"([^"]+)"`),
	);
	assert.ok(found, name);
	return Number(found[1]);
};

const LABEL_SHARE = tokenValue("--card-label-share");

const CORNER_SCALE = tokenValue("--card-corner-scale");

// the card sizes come from the table's layout; each table here gives a different one
const TABLES = [
	{
		name: "Last card at 1440x900",
		query: "?screen=table&game=last-card&state=your-turn",
		width: 1440,
		height: 900,
	},
	{
		name: "Last card at 1440x780",
		query: "?screen=table&game=last-card&state=your-turn",
		width: 1440,
		height: 780,
	},
	{
		name: "Collect at 1440x900",
		query: "?screen=table&game=collect&state=your-turn",
		width: 1440,
		height: 900,
	},
	{
		name: "Collect at 1440x780",
		query: "?screen=table&game=collect&state=your-turn",
		width: 1440,
		height: 780,
	},
	{
		name: "Last card on a phone",
		query: "?screen=table&game=last-card&state=your-turn",
		width: 360,
		height: 740,
	},
];

// run in the page: the width of an open hand's card (as laid, not the box of its tilt) and the size of its corner, kind's label and caption
const SIZES = `(() => {
  const card = document.querySelector('.seat.is-turn .hand .card');
  const size = selector => parseFloat(getComputedStyle(card.querySelector(selector)).fontSize);
  return {width:card.offsetWidth,corner:size('.corner'),kind:size('.field'),caption:size('.caption')};
})()`;

test.describe("The text of a card on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const measure = async (table) => {
		await openTable({
			page,
			query: table.query,
			width: table.width,
			height: table.height,
		});
		return page.js(SIZES);
	};
	for (const table of TABLES) {
		test(
			"is sized from its card's width, never under 12 px, with the corner larger than the words: " +
				table.name,
			async () => {
				const sizes = await measure(table);
				const card = sizes.width;
				const words = Math.max(LEAST_WORD, card * LABEL_SHARE);
				assert.ok(
					Math.abs(sizes.kind - words) <= ROUNDING,
					`the kind's label is ${sizes.kind}, not ${words}`,
				);
				assert.ok(
					Math.abs(sizes.caption - words) <= ROUNDING,
					`the caption is ${sizes.caption}, not ${words}`,
				);
				assert.ok(
					Math.abs(sizes.corner - words * CORNER_SCALE) <= ROUNDING,
					`the corner is ${sizes.corner}, not ${words * CORNER_SCALE}`,
				);
				assert.ok(
					sizes.kind >= LEAST_WORD && sizes.caption >= LEAST_WORD,
					"text under 12 px",
				);
				assert.ok(
					sizes.corner > sizes.kind,
					"the corner reads no larger than the words",
				);
			},
		);
	}
	test("the corner, label and caption read larger on the wide table's card than on the phone's", async () => {
		const large = await measure(TABLES[0]);
		const small = await measure(TABLES.at(-1));
		assert.ok(
			large.width > small.width,
			`${large.width} against ${small.width}`,
		);
		for (const part of ["corner", "kind", "caption"])
			assert.ok(
				large[part] > small[part],
				`${part}: ${large[part]} against ${small[part]}`,
			);
	});
});

// Service artwork shares the acting Collect plate's scale and leaves the corner tab clear.
const WIDTHS_HAND_SERVICE_ICONS = [360, 1024, 1440];

const TOLERANCE = 1;

const TURN_ICON = '.seat.is-turn .hand .card [data-caption="service"] img';

const measureHand = () => {
	const seat = document.querySelector(".seat.is-turn");
	const profile = seat.querySelector(".collect-aim img");
	const profileSize = profile
		? [profile.offsetWidth, profile.offsetHeight]
		: null;
	const hand = [...seat.querySelectorAll(".hand .card")].map((card) => {
		const icon = card.querySelector('[data-caption="service"] img');
		const corner = card.querySelector(".corner").getBoundingClientRect();
		const bounds = icon?.getBoundingClientRect();
		const frame = icon && getComputedStyle(icon.parentElement);
		return {
			icon: icon ? [icon.offsetWidth, icon.offsetHeight] : null,
			frame: frame && {
				radius: frame.borderRadius,
				padding: [
					frame.paddingTop,
					frame.paddingRight,
					frame.paddingBottom,
					frame.paddingLeft,
				],
				colour: frame.backgroundColor,
			},
			rim: card.getBoundingClientRect().toJSON(),
			corner: corner.toJSON(),
			hasRank: Boolean(card.querySelector(".corner .rank")),
			hasSuit: Boolean(card.querySelector(".corner .sign")),
			clearance: bounds ? bounds.top - corner.bottom : null,
		};
	});
	const waiting = [
		...document.querySelectorAll(
			'.seat:not(.is-turn) .hand .card [data-caption="service"] img',
		),
	].map((icon) => icon.offsetWidth);
	return { profileSize, hand, waiting };
};

test.describe("Service icons on the Forest table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createMatchesCollectCardArtworkActingProfileCase =
		({ width }) =>
		async () => {
			await openTable({
				page,
				query: "?screen=table&game=collect&state=your-turn",
				width,
			});
			const measured = await page.js(`(${measureHand})()`);
			assert.ok(
				measured.profileSize?.every((size) => size > 0),
				JSON.stringify(measured),
			);
			assert.equal(measured.hand.length, 6);
			for (const face of measured.hand) {
				assert.deepEqual(face.icon, measured.profileSize);
				assert.deepEqual(face.frame, {
					radius: "6px",
					padding: ["2px", "2px", "2px", "2px"],
					colour: "rgb(251, 246, 234)",
				});
				assert.ok(
					face.hasRank && face.hasSuit && face.clearance >= 0,
					JSON.stringify(face),
				);
			}
			assert.ok(
				measured.waiting.some((size) => size > 0),
				"there is artwork in the waiting hands",
			);
			await page.js(
				`document.querySelector(${JSON.stringify(TURN_ICON)}).style.inlineSize='1px'`,
			);
			const planted = await page.js(`(${measureHand})()`);
			assert.equal(planted.hand[0].icon[0], 1);
			assert.notDeepEqual(planted.hand[0].icon, planted.profileSize);
			assert.deepEqual(planted.waiting, measured.waiting);
		};
	const createKeepsLastCardRanksSuitSignsCase =
		({ width }) =>
		async () => {
			await openTable({
				page,
				query: "?screen=table&game=last-card&state=your-turn",
				width,
			});
			const measured = await page.js(`(${measureHand})()`);
			assert.equal(measured.profileSize, null);
			assert.deepEqual(measured.waiting, []);
			assert.equal(measured.hand.length, 6);
			for (const { icon, rim, corner, hasRank } of measured.hand) {
				assert.equal(icon, null);
				assert.ok(
					hasRank &&
						corner.width > 0 &&
						corner.left >= rim.left - TOLERANCE &&
						corner.right <= rim.right + TOLERANCE,
				);
			}
		};
	for (const width of WIDTHS_HAND_SERVICE_ICONS) {
		test(
			`matches Collect card artwork to the acting profile at ${width}`,
			createMatchesCollectCardArtworkActingProfileCase({ width }),
		);
		test(
			"keeps Last card ranks and suit signs without adding service artwork at " +
				width,
			createKeepsLastCardRanksSuitSignsCase({ width }),
		);
	}
});

// Measure the colours of the suit paths and the pixels their SVG instances paint.
// A use instance hides its paths. Resolve its referenced shape beside it for the
// cascade reading, and sample the original, still-instanced sign separately.
const suitPaint = (svg) => {
	svg.scrollIntoView({
		block: "center",
		inline: "nearest",
		behavior: "instant",
	});
	const use = svg.querySelector("use");
	let symbol = document.querySelector(use.getAttribute("href"));
	while (!symbol.querySelector(".suit-shape"))
		symbol = document.querySelector(
			symbol.querySelector("use").getAttribute("href"),
		);
	const shape = symbol.querySelector(".suit-shape").cloneNode(true);
	svg.append(shape);
	const style = getComputedStyle(shape);
	const paint = { fill: style.fill, stroke: style.stroke };
	shape.remove();
	// Read the expected colour on the host. A path carrying the wrong suit would otherwise supply its own answer.
	const reference = document.createElementNS(svg.namespaceURI, "rect");
	reference.style.cssText = "fill:var(--suit-frame);stroke:var(--paper)";
	svg.append(reference);
	const expected = {
		fill: getComputedStyle(reference).fill,
		stroke: getComputedStyle(reference).stroke,
	};
	reference.remove();
	// Some buttons have the same ground as the suit. Expose a missing fill when sampling the actual use instance.
	svg.style.backgroundColor = "black";
	const box = svg.getBoundingClientRect(),
		points = [];
	for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++) {
		for (let y = Math.ceil(box.top); y < Math.floor(box.bottom); y++)
			points.push([x, y]);
	}
	return { paint, expected, points };
};

test.describe("Free-standing suit signs", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createPaintsSuitColourInsideWhiteLinesCase =
		({ query, label, selector }) =>
		async () => {
			await openTable({ page, query, width: 1440 });
			if (label === "named joker") {
				await page.js(
					"document.querySelector('.suits [data-suit=leaf]').click()",
				);
				await page.settle();
			}
			const signs = `document.querySelectorAll(${JSON.stringify(selector)})`;
			const count = await page.js(`${signs}.length`);
			assert.equal(count, label === "suit buttons" ? 4 : 1);
			for (let i = 0; i < count; i++) {
				const { paint, expected, points } = await page.js(
					`(${suitPaint})(${signs}[${i}])`,
				);
				assert.deepEqual(paint, expected);
				const rgb = expected.fill.match(/\d+/g).map(Number);
				assert.ok(
					pixelsAt(await page.captureFrame(), points).some((pixel) =>
						pixel.every((v, channelIndex) => v === rgb[channelIndex]),
					),
					"visible suit-coloured fill",
				);
			}
		};
	for (const [label, query, selector] of [
		[
			"suit buttons",
			"?screen=table&game=last-card&state=suit-choice",
			".suits button svg",
		],
		[
			"named joker",
			"?screen=table&game=last-card&state=suit-choice",
			".pile-stack .top-card .corner .sign",
		],
		[
			"missed answer in the end report",
			"?screen=end&game=last-card&seats=3",
			".end-miss:first-child .end-rank svg",
		],
	]) {
		test(
			`paints the suit colour inside the white lines of the ${label}`,
			createPaintsSuitColourInsideWhiteLinesCase({ query, label, selector }),
		);
	}
});
