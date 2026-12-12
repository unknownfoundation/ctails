// Read the sidebar, card controls and source list at both widths and browser colour preferences.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { addressPage } from "../addresses/page.mjs";
import { browser } from "../lib/browser.mjs";
import { builtAddress, PHONE, PORT, VIEWS } from "./built-address.mjs";

const AURORA = "databases/amazon-aurora/index.html";
const CONTAINERS = "containers/index.html";
const STORAGE = "storage/index.html";
const TRANSFORM = "migration/aws-transform-mgn/index.html";
const PRICING = "https://aws.amazon.com/rds/aurora/pricing/";
const INK = "rgb(16, 19, 28)";
const PAPER = "rgb(255, 255, 255)";
const CLEAR = "rgba(0, 0, 0, 0)";
const TILE_COLOURS = [
	"rgb(42, 110, 0)",
	"rgb(255, 212, 0)",
	"rgb(31, 109, 194)",
	"rgb(196, 55, 26)",
];
const TOLERANCE = 1;
const MARK_HEIGHT = 44;
const EARLIER_CHIP_PADDING = 8;
// Aurora’s title plate and icon keep their measured positions. The group pill follows the later overlap decision.
// the owners narrowed the icon's white edge from 8 to 6 px a side: the well loses 4 px (and the desktop plate with it)
const PHONE_TITLE_GEOMETRY = [123.1875, 12, 68];
const DESKTOP_TITLE_GEOMETRY = [100, 24, 80];
const DRAWER_SETTLE = 240;
const HISTORY_ROOT = new URL(
	process.env.SOUP_HISTORY_ROOT ?? "../../dist/",
	import.meta.url,
);
const HISTORY_CARD = "cloudsoup/storage/amazon-s3/index.html";
const SIBLING_PRODUCT = "cloudballoon/index.html";
const THEMES = ["light", "dark"];
const root = process.env.SOUP_FOLLOW_UP_URL
	? new URL(process.env.SOUP_FOLLOW_UP_URL)
	: null;
const frames = process.env.SOUP_FOLLOW_UP_FRAMES;

const address = (path) =>
	root ? new URL(path, root).href : builtAddress("cloudsoup", path);

describe("Cloud Soup follow-ups", () => {
	let tab;
	before(async () => {
		tab = await browser(PORT, { settled: true, steady: true });
	});
	after(async () => {
		await tab?.close();
	});

	async function read(measure, ...args) {
		const { result, exceptionDetails } = await tab.send("Runtime.evaluate", {
			expression: `(${measure})(...${JSON.stringify(args)})`,
			awaitPromise: true,
			returnByValue: true,
		});
		if (exceptionDetails)
			throw new Error(
				exceptionDetails.exception?.description ?? exceptionDetails.text,
			);
		return result.value;
	}

	async function capture(name, selector) {
		if (!frames) return;
		await read(async (target) => {
			document
				.querySelector(target)
				.scrollIntoView({ block: "center", behavior: "instant" });
			const visibleImages = [...document.images].filter((image) => {
				const box = image.getBoundingClientRect();
				return (
					image.checkVisibility() && box.bottom > 0 && box.top < innerHeight
				);
			});
			await Promise.all(
				visibleImages.map(async (image) => {
					image.loading = "eager";
					await image.decode();
				}),
			);
		}, selector);
		await tab.settle({ holdLoops: true });
		mkdirSync(frames, { recursive: true });
		writeFileSync(join(frames, name + ".png"), await tab.frame());
	}

	function followUp(id, title, path, selector, check) {
		for (const theme of THEMES) {
			for (const view of VIEWS) {
				const name = `${id}-${view.width}-${theme}`;
				it(`${id} ${title} at ${view.width}px in ${theme}`, async () => {
					await tab.send("Emulation.setEmulatedMedia", {
						features: [{ name: "prefers-color-scheme", value: theme }],
					});
					if (root?.protocol === "http:")
						await tab.send("Storage.clearDataForOrigin", {
							origin: root.origin,
							storageTypes: "all",
						});
					await tab.load(address(path), view);
					try {
						await check(view, (path) => tab.load(address(path), view));
					} finally {
						await capture(name, selector);
					}
					assert.equal(
						await read(
							(scheme) =>
								matchMedia(`(prefers-color-scheme: ${scheme})`).matches,
							theme,
						),
						true,
					);
				});
			}
		}
	}

	followUp(
		"SF.01",
		"service rows have neutral paint at rest, on hover and when current",
		AURORA,
		".go[aria-current]",
		async (view) => {
			if (view === PHONE) await tab.act({ press: "#services" }, DRAWER_SETTLE);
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
				const point = await read((selector) => {
					const row = document.querySelector(selector);
					row.scrollIntoView({ block: "center", behavior: "instant" });
					const { x, y, width, height } = row.getBoundingClientRect();
					return { x: x + width / 2, y: y + height / 2 };
				}, selector);
				await tab.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					...point,
				});
				const hovered = await read(
					(selector) => document.querySelector(selector).matches(":hover"),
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
					[...document.querySelectorAll(".side .cyc-mark")].every(
						(dot) =>
							getComputedStyle(dot).backgroundColor !== "rgba(0, 0, 0, 0)",
					),
				),
			);
		},
	);

	followUp(
		"FN.02",
		"the area tiles keep their earlier backgrounds and plain headings",
		CONTAINERS,
		".ov-grp",
		async (_view, load) => {
			const tiles = () =>
				[...document.querySelectorAll(".ov-grp")].map((tile) => ({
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
	);

	followUp(
		"FN.04",
		"Search the web ends each eligible section in its original button form",
		AURORA,
		"[data-web-search]",
		async () => {
			const buttons = await read(() =>
				[...document.querySelectorAll("[data-web-search]")].map((link) => {
					const style = getComputedStyle(link);
					const section = link.closest(".sec");
					const final = section.lastElementChild;
					return {
						label: link.textContent.trim(),
						face: style.backgroundColor,
						border: style.borderTop,
						depth: style.boxShadow,
						height: link.offsetHeight,
						radius: style.borderTopLeftRadius,
						atEnd: link === final || final.contains(link),
						glyphs: link.querySelectorAll("svg").length,
					};
				}),
			);
			const button = {
				label: "Search the web",
				face: PAPER,
				border: `3px solid ${INK}`,
				depth: `${INK} 0px 3px 0px 0px`,
				height: MARK_HEIGHT,
				radius: "8px",
				atEnd: true,
				glyphs: 1,
			};
			assert.deepEqual(
				buttons,
				buttons.map(() => button),
				"Search the web must keep its paper face, ink border, ink depth and word",
			);
			assert.ok(buttons.length > 1);
			assert.deepEqual(
				await read(() =>
					[...document.querySelectorAll(".panel .sec")]
						.filter(
							(section) => !section.querySelector(":scope > [data-web-search]"),
						)
						.map((section) => section.id),
				),
				[],
			);
			assert.ok(
				await read(() =>
					[...document.querySelectorAll("[data-web-search]")].every(
						(link) =>
							link.matches('a[target="_blank"][rel="noopener noreferrer"]') &&
							new URL(link.href).protocol === "https:" &&
							[...new URL(link.href).searchParams.keys()].join() === "q",
					),
				),
			);
		},
	);

	function readTitle() {
		const box = (selector) =>
			document.querySelector(selector).getBoundingClientRect();
		const plate = box(".svc-head .plate");
		const group = box(".soup-tabs");
		const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(
			document.querySelector(".soup-tabs"),
		);
		return {
			geometry: [
				plate.height,
				box(".svc-head .well").left - plate.left,
				box(".svc-head h1").left - plate.left,
			],
			overlap:
				group.top < plate.bottom &&
				group.bottom > plate.bottom &&
				group.left < plate.right &&
				group.right > plate.right &&
				group.right <= innerWidth,
			padding: [parseFloat(paddingInlineStart), parseFloat(paddingInlineEnd)],
		};
	}

	followUp(
		"FN.03",
		"the title plate and icon preserve their measured geometry",
		AURORA,
		".svc-head .plate",
		async (view) => {
			const { geometry } = await read(readTitle);
			const expected =
				view === PHONE ? PHONE_TITLE_GEOMETRY : DESKTOP_TITLE_GEOMETRY;
			assert.ok(
				geometry.every(
					(value, index) => Math.abs(value - expected[index]) <= TOLERANCE,
				),
				"Title geometry " + JSON.stringify({ geometry, expected }),
			);
			assert.equal(
				await read(
					() =>
						document.querySelectorAll(".svc-head .masthead a, .kind-head a")
							.length,
				),
				0,
			);
		},
	);

	followUp(
		"E8",
		"the Object chip crosses the S3 title plate and has space on both sides",
		"storage/amazon-s3/index.html",
		".svc-head .masthead",
		async () => {
			const { overlap, padding } = await read(readTitle);
			assert.ok(overlap, "the chip crosses the title plate’s lower corner");
			const [start, end] = padding;
			assert.ok(
				start > EARLIER_CHIP_PADDING && start === end,
				"the chip has wider, balanced side padding: " + JSON.stringify(padding),
			);
			assert.equal(
				await read(() =>
					document.querySelector(".soup-tabs").textContent.trim(),
				),
				"Object",
			);
		},
	);

	followUp(
		"SF.04",
		"the card keeps its source links in the numbered list below the headings",
		AURORA,
		".svc-head .plate",
		async (_view, load) => {
			const sources = await read((pricing) => {
				const article = document.querySelector(".soup-svc");
				const list = article.querySelector(".source-list ol");
				const rows = [...list.children];
				return {
					headingSources: article.querySelectorAll(
						".svc-head .masthead a, .kind-head a, .sec-head a",
					).length,
					pricingRows: rows.filter(
						(row) => row.firstElementChild.href === pricing,
					).length,
					numbered: rows.every((row) =>
						getComputedStyle(row, "::before").content.includes("counter("),
					),
					listLast:
						list.closest(".source-list") ===
						article.querySelector(".col-main").lastElementChild,
					documentationRows: rows.filter(
						(row) =>
							new URL(row.firstElementChild.href).host ===
							"docs.aws.amazon.com",
					).length,
				};
			}, PRICING);
			assert.equal(
				sources.headingSources,
				0,
				"The title and Cost must have no adjoining source marks",
			);
			assert.equal(sources.pricingRows, 1);
			assert.equal(sources.numbered, true);
			assert.equal(sources.listLast, true);
			assert.ok(sources.documentationRows > 0);
			await load(TRANSFORM);
			await tab.act({ press: '.marks a[data-kind="cost"]' }, DRAWER_SETTLE);
			const pricingTarget = await read(() => {
				const cost = document.querySelector('.marks a[data-kind="cost"]');
				const row = document.querySelector(cost.hash);
				return (
					row.matches(".source-list ol > li") &&
					row.querySelector("a").target === "_blank" &&
					location.hash === cost.hash &&
					cost.getAttribute("aria-current") === "location"
				);
			});
			assert.equal(
				pricingTarget,
				true,
				"A pricing-only Cost button must still reach and mark its destination",
			);
			if (frames) await load(AURORA);
		},
	);

	followUp(
		"FN.01",
		"Previous and Next meet opposite edges of the text column",
		AURORA,
		".soup-bar",
		async () => {
			const geometry = await read(() => {
				const bar = document.querySelector(".soup-bar");
				const bounds = (node) => {
					const { left, right, top, bottom, width } =
						node.getBoundingClientRect();
					return { left, right, top, bottom, width };
				};
				const column = bounds(document.querySelector(".soup-svc .col-main"));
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
	);

	followUp(
		"SF.06",
		"the steps have the same space above and below as adjacent card sections",
		AURORA,
		".soup-bar",
		async () => {
			const gaps = await read(() => {
				const box = (selector) =>
					document.querySelector(selector).getBoundingClientRect();
				const last = box(".source-list");
				const cost = box('.panel[data-kind="cost"]');
				const steps = box(".soup-bar");
				return {
					between: last.top - cost.bottom,
					above: steps.top - last.bottom,
					below: box("#foot").top - steps.bottom,
				};
			});
			assert.ok(
				gaps.between > 0 &&
					Math.max(
						Math.abs(gaps.above - gaps.between),
						Math.abs(gaps.below - gaps.between),
					) <= TOLERANCE,
				`Section gap ${gaps.between}px, above steps ${gaps.above}px, below steps ${gaps.below}px`,
			);
		},
	);

	for (const view of VIEWS)
		for (const sibling of [false, true]) {
			it(
				"FN.11 Back returns to the reading position at " +
					view.width +
					" from " +
					(sibling ? "a sibling product" : "another Soup card"),
				async () => {
					const reading = new URL(HISTORY_CARD, HISTORY_ROOT).href;
					const page = addressPage(tab);
					await page.setViewport({ ...view, mobile: view === PHONE });
					await tab.load(reading, view);
					const { position, nearby } = await read(() => {
						const step = document.querySelector("#previous, #prev");
						step.scrollIntoView({ block: "center", behavior: "instant" });
						return { position: scrollY, nearby: step.href };
					});
					const { currentIndex, entries } = await tab.send(
						"Page.getNavigationHistory",
					);
					const destination = sibling
						? new URL(SIBLING_PRODUCT, HISTORY_ROOT).href
						: nearby;
					await tab.send("Page.navigate", { url: destination });
					await page.until(
						(url) =>
							location.href === url && document.readyState === "complete",
						"The destination did not load",
						destination,
					);
					await tab.send("Page.navigateToHistoryEntry", {
						entryId: entries[currentIndex].id,
					});
					await page.until(
						(url) =>
							location.href === url && document.readyState === "complete",
						"Back did not return to the card",
						reading,
					);
					await tab.settle({ holdLoops: true });
					const restored = await read(() => scrollY);
					assert.ok(
						Math.abs(restored - position) <= TOLERANCE,
						"Back returned to " + restored + " from " + position,
					);
					assert.ok(position > 0);
				},
			);
		}

	followUp(
		"SF.07",
		"the Cost menu icon has no black outline",
		AURORA,
		".marks",
		async () => {
			const icons = await read(() =>
				[...document.querySelectorAll(".marks a .mark")].map((icon) => {
					const shape = getComputedStyle(icon, "::before");
					return {
						kind: icon.dataset.kind,
						shadow: shape.boxShadow,
						outline: shape.outlineStyle,
					};
				}),
			);
			assert.deepEqual(
				icons.find((icon) => icon.kind === "cost"),
				{ kind: "cost", shadow: "none", outline: "none" },
				"Cost must use the same unoutlined glyph treatment as the other menu icons",
			);
			assert.ok(
				icons.length > 1 &&
					icons.every(
						(icon) => icon.shadow === "none" && icon.outline === "none",
					),
			);
		},
	);
});
