import assert from "node:assert/strict";
import { PHONE } from "../../shared/support/look/catalogue-page.mjs";
import { assertSearchMarkAppearance } from "../../shared/support/addresses/search-mark-appearance.mjs";

const checkServiceRowAndTilePaint = ({ registerCardCase, read, stepState }) => {
	registerCardCase({
		id: "service-row-paint",
		title: "service rows have neutral paint at rest, on hover and when current",
		path: AURORA,
		selector: ".go[aria-current]",
		check: async (view) => {
			if (view === PHONE)
				await stepState.tab.act({ press: "#services" }, DRAWER_SETTLE);
			const servicePaint = () =>
				[...document.querySelectorAll(".side .go")].map((link) => {
					const style = getComputedStyle(link);
					const ink = getComputedStyle(document.documentElement).color;
					return [
						style.backgroundColor,
						style.color === ink,
						style.boxShadow,
						...["Top", "Right", "Bottom", "Left"].map(
							(edge) => style[`border${edge}Width`],
						),
					];
				});
			const rest = await read(servicePaint);
			const hoverPaint = [];
			for (const selector of [
				".side .go:not([aria-current])",
				'.side .go[aria-current="page"]',
			]) {
				const point = await read((targetSelector) => {
					const row = document.querySelector(targetSelector);
					row.scrollIntoView({ block: "center", behavior: "instant" });
					const { x, y, width, height } = row.getBoundingClientRect();
					return { x: x + width / 2, y: y + height / 2 };
				}, selector);
				await stepState.tab.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					...point,
				});
				const hovered = await read(
					(targetSelector) =>
						document.querySelector(targetSelector).matches(":hover"),
					selector,
				);
				hoverPaint.push({ paint: await read(servicePaint), hovered });
			}
			const neutral = [CLEAR, true, "none", "0px", "0px", "0px", "0px"];
			const neutralRows = rest.map(() => neutral);
			assert.deepEqual(
				[rest, ...hoverPaint.map((state) => state.paint)],
				[neutralRows, neutralRows, neutralRows],
				"Service rows must use clear backgrounds, neutral ink and zero edge or shadow",
			);
			assert.ok(rest.length > 1);
			assert.ok(hoverPaint.every((state) => state.hovered));
			assert.ok(
				await read(() =>
					[...document.querySelectorAll(".side .cycle-mark")].every(
						(dot) =>
							getComputedStyle(dot).backgroundColor !== "rgba(0, 0, 0, 0)",
					),
				),
			);
		},
	});

	registerCardCase({
		id: "area-tile-paint",
		title: "the area tiles keep their earlier backgrounds and plain headings",
		path: CONTAINERS,
		selector: ".overview-group",
		check: async (_view, load) => {
			const tiles = () =>
				[...document.querySelectorAll(".overview-group")].map((tile) => ({
					paint: getComputedStyle(tile).backgroundColor,
					headingLinks: tile.querySelectorAll(
						"h3 :is(a, button, svg), :scope > :is(a, button)",
					).length,
				}));
			assert.deepEqual(
				await read(tiles),
				TILE_COLOURS.map((paint) => ({ paint, headingLinks: 0 })),
			);
			await load(STORAGE);
			assert.deepEqual(
				(await read(tiles)).slice(0, TILE_COLOURS.length),
				TILE_COLOURS.map((paint) => ({ paint, headingLinks: 0 })),
			);
			if (frames) await load(CONTAINERS);
		},
	});

	registerCardCase({
		id: "quiet-search-chip",
		title: "Search the web ends each eligible section in its quiet chip form",
		path: AURORA,
		selector: "[data-web-search]",
		check: () => assertSearchMarkAppearance(read),
	});
};

const checkReadTitle = ({ registerCardCase, read }) => {
	const readTitle = () => {
		const box = (selector) =>
			document.querySelector(selector).getBoundingClientRect();
		const plate = box(".service-head .plate");
		const group = box(".soup-tabs");
		const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(
			document.querySelector(".soup-tabs"),
		);
		return {
			geometry: [
				plate.height,
				box(".service-head .well").left - plate.left,
				box(".service-head h1").left - plate.left,
			],
			overlap:
				group.top < plate.bottom &&
				group.bottom > plate.bottom &&
				group.left < plate.right &&
				group.right > plate.right &&
				group.right <= innerWidth,
			padding: [parseFloat(paddingInlineStart), parseFloat(paddingInlineEnd)],
		};
	};

	registerCardCase({
		id: "title-plate-geometry",
		title: "the title plate and icon preserve their measured geometry",
		path: AURORA,
		selector: ".service-head .plate",
		check: async (view) => {
			const { geometry } = await read(readTitle);
			const expected =
				view === PHONE ? PHONE_TITLE_GEOMETRY : DESKTOP_TITLE_GEOMETRY;
			assert.ok(
				geometry.every(
					(value, index) => Math.abs(value - expected[index]) <= TOLERANCE,
				),
				`Title geometry ${JSON.stringify({ geometry, expected })}`,
			);
			assert.equal(
				await read(
					() =>
						document.querySelectorAll(".service-head .masthead a, .kind-head a")
							.length,
				),
				0,
			);
		},
	});

	registerCardCase({
		id: "object-chip-overlap",
		title:
			"the Object chip crosses the S3 title plate and has space on both sides",
		path: "storage/amazon-s3/index.html",
		selector: ".service-head .masthead",
		check: async () => {
			const { overlap, padding } = await read(readTitle);
			assert.ok(overlap, "the chip crosses the title plate’s lower corner");
			const [start, end] = padding;
			assert.ok(
				start > EARLIER_CHIP_PADDING && start === end,
				`the chip has wider, balanced side padding: ${JSON.stringify(padding)}`,
			);
			assert.equal(
				await read(() =>
					document.querySelector(".soup-tabs").textContent.trim(),
				),
				"Object",
			);
		},
	});
};

const checkCardSourcesAndNavigation = ({
	registerCardCase,
	read,
	stepState,
}) => {
	registerCardCase({
		id: "numbered-sources-and-cost",
		title:
			"the card shows numbered sources and brings a pricing-only Cost destination into view",
		path: AURORA,
		selector: ".service-head .plate",
		check: async (_view, load) => {
			const numbering = await read(() =>
				[
					...document.querySelectorAll(".soup-service .source-list ol > li"),
				].map((row) =>
					getComputedStyle(row, "::before").content.includes("counter("),
				),
			);
			assert.ok(numbering.length > 0 && numbering.every(Boolean));
			await load(TRANSFORM);
			await stepState.tab.act(
				{ press: '.marks a[data-kind="cost"]' },
				DRAWER_SETTLE,
			);
			const pricingTarget = await read(() => {
				const cost = document.querySelector('.marks a[data-kind="cost"]');
				const row = document.querySelector(cost.hash);
				const bounds = row.getBoundingClientRect();
				const tabs = cost.closest(".marks").getBoundingClientRect();
				return bounds.bottom > tabs.bottom && bounds.top < innerHeight;
			});
			assert.equal(
				pricingTarget,
				true,
				"A pricing-only Cost button must still reach and mark its destination",
			);
			if (frames) await load(AURORA);
		},
	});

	registerCardCase({
		id: "previous-next-edges",
		title: "Previous and Next meet opposite edges of the text column",
		path: AURORA,
		selector: ".soup-bar",
		check: async () => {
			const geometry = await read(() => {
				const bar = document.querySelector(".soup-bar");
				const bounds = (node) => {
					const { left, right, top, bottom, width } =
						node.getBoundingClientRect();
					return { left, right, top, bottom, width };
				};
				const column = bounds(
					document.querySelector(".soup-service .column-main"),
				);
				return {
					column,
					buttons: [...bar.querySelectorAll("a")].map((link) => {
						const current = bounds(link);
						link.style.inlineSize = "max-content";
						const contentWidth = bounds(link).width;
						link.style.removeProperty("inline-size");
						return {
							...current,
							contentWidth,
							within:
								current.left >= column.left && current.right <= column.right,
						};
					}),
				};
			});
			const [previous, next] = geometry.buttons;
			assert.ok(
				Math.abs(previous.left - geometry.column.left) <= TOLERANCE &&
					Math.abs(next.right - geometry.column.right) <= TOLERANCE,
				"The buttons must meet the text column’s outside edges " +
					JSON.stringify(geometry),
			);
			assert.ok(next.left >= previous.right || next.top >= previous.bottom);
			assert.ok(
				geometry.buttons.every(
					(button) =>
						button.within && button.width <= button.contentWidth + TOLERANCE,
				),
			);
		},
	});
};

const AURORA = "databases/amazon-aurora/index.html";

const CONTAINERS = "containers/index.html";

const STORAGE = "storage/index.html";

const TRANSFORM = "migration/aws-transform-mgn/index.html";

const CLEAR = "rgba(0, 0, 0, 0)";

const TILE_COLOURS = [
	"rgb(42, 110, 0)",
	"rgb(255, 212, 0)",
	"rgb(31, 109, 194)",
	"rgb(196, 55, 26)",
];

const TOLERANCE = 1;

const EARLIER_CHIP_PADDING = 8;

// The icon's 6 px white edge determines the plate and well geometry.
const PHONE_TITLE_GEOMETRY = [123.1875, 12, 68];

const DESKTOP_TITLE_GEOMETRY = [100, 24, 80];

const DRAWER_SETTLE = 240;

const frames = process.env.SOUP_CARD_LAYOUT_FRAMES;

export {
	checkServiceRowAndTilePaint,
	checkReadTitle,
	checkCardSourcesAndNavigation,
	AURORA,
	frames,
	TOLERANCE,
};
