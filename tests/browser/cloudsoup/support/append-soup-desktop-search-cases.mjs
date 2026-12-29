import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
	cardAddresses,
	cardGridMeasurements,
	GRID_CARDS,
	readComparisonMeasurements,
	TABLE_WIDTHS,
} from "./card-layout.mjs";

const buildClickingOutsideDesktopSearchKeepsCases = ({
	page,
	url,
	caseStorage,
	caseServiceSearch,
}) => [
	{
		name: "clicking outside desktop search keeps the query and visible first result",
		async run() {
			await page.open(
				url(`${caseStorage}?search=${encodeURIComponent(caseServiceSearch)}`),
			);
			await page.until(
				() => document.querySelector("#results a.overview-service-link"),
				"The expected result did not appear",
			);
			const search = () =>
				page.read(() => {
					const first = document.querySelector(
						"#results a.overview-service-link",
					);
					const visible = first?.checkVisibility({
						visibilityProperty: true,
					});
					return {
						query: document.querySelector("#find").value,
						first: visible ? first.textContent.trim() : null,
					};
				});
			assert.deepEqual(await search(), {
				query: caseServiceSearch,
				first: "AWS Elastic Disaster Recovery",
			});
			await page.read(() => document.querySelector(".fam").click());
			assert.deepEqual(await search(), {
				query: caseServiceSearch,
				first: "AWS Elastic Disaster Recovery",
			});
			await page.read(() => {
				const field = document.querySelector("#find");
				field.value = "";
				field.dispatchEvent(new Event("input", { bubbles: true }));
			});
			assert.deepEqual(await search(), { query: "", first: null });
		},
	},
];

const comparisonHasFinding = (table) =>
	table.oldCue ||
	table.headsOutside ||
	table.scrolledHeadsOutside ||
	table.scrolledHeadsCovered ||
	table.cellsOutside ||
	table.pageOverflow ||
	table.loneIcon ||
	table.bars ||
	table.missingLabels ||
	table.misplacedCondition ||
	(table.overflows &&
		!(table.cue && table.labelled && table.keyboard && table.endScroll > 0)) ||
	(!table.overflows &&
		(table.hasRail || table.keyboard || table.endScroll > 0));

const buildComparisonFitsOrExposesNamedCases = ({
	built,
	send,
	tab,
	paintWidth,
	caseDesktopViewHeight,
	casePhoneViewWidth,
	visit,
	page,
	key,
	caseDesktopView,
}) => [
	{
		name: "Every comparison fits or exposes its named keyboard scroller at all five widths",
		async run() {
			const addresses = cardAddresses(built)
				.map((address) => ({
					address,
					count: [
						...readFileSync(resolve(built, address), "utf8").matchAll(
							/<table class="comparison"/g,
						),
					].length,
				}))
				.filter((entry) => entry.count > 0);
			const failures = [];
			let tables = 0;
			let usedKeyboard = false;
			try {
				await send(tab, "Emulation.setScrollbarsHidden", { hidden: false });
				for (const width of TABLE_WIDTHS) {
					await paintWidth({
						tab,
						width,
						height: caseDesktopViewHeight,
						mobile: width === casePhoneViewWidth,
					});
					for (const { address, count } of addresses) {
						await visit(address);
						const measurements = await readComparisonMeasurements(page);
						assert.equal(measurements.length, count, `${address} at ${width}`);
						tables += measurements.length;
						for (const table of measurements) {
							if (comparisonHasFinding(table)) {
								failures.push({ width, address, ...table });
							}
						}
						if (
							!usedKeyboard &&
							measurements.some((table) => table.overflows && table.keyboard)
						) {
							const focused = await page.read(() => {
								const frame = [
									...document.querySelectorAll('.table-frame[tabindex="0"]'),
								].find((region) => region.scrollWidth > region.clientWidth);
								frame.scrollLeft = 0;
								frame.focus();
								return document.activeElement === frame;
							});
							assert.ok(
								focused,
								`${address}: the scroll region did not take focus`,
							);
							await key(tab, "ArrowRight");
							await page.until(
								() => document.activeElement.scrollLeft > 0,
								"Arrow Right did not scroll the focused comparison",
							);
							usedKeyboard = true;
						}
					}
				}
			} finally {
				await send(tab, "Emulation.setScrollbarsHidden", { hidden: true });
				await paintWidth({
					tab,
					width: caseDesktopView[0],
					height: caseDesktopView[1],
					mobile: caseDesktopView[2],
				});
			}
			assert.ok(tables > 0, "Measured no comparisons");
			assert.deepEqual(failures, []);
		},
	},
];

const buildCardHasTwoAlignedColumnsCases = ({
	caseCardGridColumns,
	casePhoneViewWidth,
	paintWidth,
	tab,
	caseDesktopViewHeight,
	visit,
	page,
	caseDesktopView,
}) => [
	{
		name: "A card has two aligned columns at 1440 and one at 1024, with full-width tables",
		async run() {
			try {
				for (const [width, expected] of caseCardGridColumns) {
					const isPhone = width === casePhoneViewWidth;
					await paintWidth({
						tab,
						width,
						height: caseDesktopViewHeight,
						mobile: isPhone,
					});
					for (const address of GRID_CARDS) {
						await visit(address);
						const result = await page.read(cardGridMeasurements);
						const label = `${address} at ${width}`;
						assert.ok(
							result.panels.length > 0 &&
								result.panels.every((count) => count === expected),
							label,
						);
						assert.ok(
							result.grids.length > 0 &&
								result.grids.every(
									({ items, actual, nested }) =>
										actual ===
										(nested ? 1 : Math.max(1, Math.min(items, expected))),
								),
							`${label}: ${JSON.stringify(result.grids)}`,
						);
						assert.deepEqual(result.misaligned, [], label);
						assert.ok(result.fullTables.every(Boolean), label);
						const bodySize = await page.read((token) => {
							const probe = document.createElement("span");
							probe.style.fontSize = `var(${token})`;
							document.querySelector(".soup-service").append(probe);
							const size = parseFloat(getComputedStyle(probe).fontSize);
							probe.remove();
							return size;
						}, "--type-1");
						assert.equal(result.bodySize, bodySize, label);
						assert.ok(
							result.tabSize === result.bodySize &&
								result.tabSize < result.titleSize,
							label,
						);
					}
				}
			} finally {
				await paintWidth({
					tab,
					width: caseDesktopView[0],
					height: caseDesktopView[1],
					mobile: caseDesktopView[2],
				});
			}
		},
	},
	{
		name: "Default lines, options and section gaps stay in their place in the card grid",
		async run() {
			const results = [];
			for (const address of GRID_CARDS) {
				await visit(address);
				results.push(await page.read(cardGridMeasurements));
			}
			for (const field of ["underDefault", "options", "fullTables"]) {
				const resultsForField = results.flatMap((result) => result[field]);
				assert.ok(
					resultsForField.length > 0 && resultsForField.every(Boolean),
					field,
				);
			}
			const gaps = results.flatMap((result) => result.sectionGaps);
			assert.ok(gaps.length > 0, "no adjacent sections were measured");
			assert.deepEqual(
				gaps.filter(({ gap, limit }) => gap > limit + 1 || gap < limit - 1),
				[],
			);
		},
	},
];

const buildMenuMarksCurrentServiceRowsCases = ({
	caseMenuWidths,
	paintWidth,
	tab,
	caseDesktopViewHeight,
	visit,
	caseEfs,
	caseTabletViewWidth,
	key,
	page,
	caseMinMenuTargetHeight,
	caseMenuWellSize,
	caseDesktopView,
	s3,
}) => [
	{
		name: "the menu marks the current service and its rows fit the icon and keyboard target",
		async run() {
			try {
				for (const width of caseMenuWidths) {
					await paintWidth({
						tab,
						width,
						height: caseDesktopViewHeight,
						mobile: false,
					});
					await visit(
						caseEfs + (width === caseTabletViewWidth ? "?dialog=areas" : ""),
					);
					const selector = '.side-rows .go[aria-current="page"]';
					await key(tab, "Tab");
					assert.ok(
						await page.read(
							(target, minTargetHeight, wellSize) => {
								const active = document.querySelector(target);
								if (!active?.checkVisibility() || active.closest("[inert]"))
									return false;
								active.focus();
								const focus = getComputedStyle(active);
								const rows = [
									...document.querySelectorAll(".side :is(.go-side-area, .go)"),
								];
								return (
									document.activeElement === active &&
									focus.outlineStyle !== "none" &&
									rows.every(
										(row) =>
											row.getBoundingClientRect().height >= minTargetHeight,
									) &&
									[...document.querySelectorAll(".side-rows .well")].every(
										(well) =>
											well.offsetHeight === wellSize &&
											well.offsetWidth === wellSize,
									)
								);
							},
							selector,
							caseMinMenuTargetHeight,
							caseMenuWellSize,
						),
						`Menu geometry or focus at ${width}`,
					);
				}
			} finally {
				await paintWidth({
					tab,
					width: caseDesktopView[0],
					height: caseDesktopView[1],
					mobile: caseDesktopView[2],
				});
			}
		},
	},
	{
		name: "the S3 storage-class comparison fits its desktop frame",
		async run() {
			await visit(`${s3}#amazon-s3--storage-classes`);
			assert.ok(
				await page.read(() => {
					const frame = document.querySelector(
						"#amazon-s3--storage-classes .table-frame",
					);
					return (
						frame?.clientWidth > 0 && frame.scrollWidth === frame.clientWidth
					);
				}),
			);
		},
	},
];

const buildTrailingDatabasesTileLandsFirstCases = ({
	caseDatabaseLayouts,
	paintWidth,
	tab,
	caseDesktopView,
	visit,
	page,
	caseDatabaseGroupCount,
}) => [
	{
		name: "The trailing Databases tile lands at the first column in the three-column layout",
		async run() {
			try {
				for (const [width, columns, span] of caseDatabaseLayouts) {
					await paintWidth({
						tab,
						width,
						height: caseDesktopView[1],
						mobile: caseDesktopView[2],
					});
					await visit("databases/index.html");
					assert.ok(
						await page.read(
							(count, expected, total) => {
								const groups = document.querySelector(".overview-groups");
								const last = groups.lastElementChild;
								return (
									groups.children.length === total &&
									getComputedStyle(groups).columnCount === count &&
									getComputedStyle(last).columnSpan === expected &&
									(expected !== "all" ||
										Math.abs(
											last.getBoundingClientRect().left -
												groups.getBoundingClientRect().left,
										) <= 1)
								);
							},
							columns,
							span,
							caseDatabaseGroupCount,
						),
					);
				}
			} finally {
				await paintWidth({
					tab,
					width: caseDesktopView[0],
					height: caseDesktopView[1],
					mobile: caseDesktopView[2],
				});
			}
		},
	},
];

export const appendSoupDesktopSearchCases = ({
	viewport,
	cases,
	page,
	url,
	storage: caseStorage,
	serviceSearch: caseServiceSearch,
	built,
	send,
	tab,
	paintWidth,
	desktopViewHeight: caseDesktopViewHeight,
	phoneViewWidth: casePhoneViewWidth,
	visit,
	key,
	desktopView: caseDesktopView,
	cardGridColumns: caseCardGridColumns,
	menuWidths: caseMenuWidths,
	efs: caseEfs,
	tabletViewWidth: caseTabletViewWidth,
	minMenuTargetHeight: caseMinMenuTargetHeight,
	menuWellSize: caseMenuWellSize,
	s3: S3,
	databaseLayouts: caseDatabaseLayouts,
	databaseGroupCount: caseDatabaseGroupCount,
}) => {
	if (viewport === "desktop")
		cases.push(
			...buildClickingOutsideDesktopSearchKeepsCases({
				page,
				url,
				caseStorage,
				caseServiceSearch,
			}),
			...buildComparisonFitsOrExposesNamedCases({
				built,
				send,
				tab,
				paintWidth,
				caseDesktopViewHeight,
				casePhoneViewWidth,
				visit,
				page,
				key,
				caseDesktopView,
			}),
			...buildCardHasTwoAlignedColumnsCases({
				caseCardGridColumns,
				casePhoneViewWidth,
				paintWidth,
				tab,
				caseDesktopViewHeight,
				visit,
				page,
				caseDesktopView,
			}),
			...buildMenuMarksCurrentServiceRowsCases({
				caseMenuWidths,
				paintWidth,
				tab,
				caseDesktopViewHeight,
				visit,
				caseEfs,
				caseTabletViewWidth,
				key,
				page,
				caseMinMenuTargetHeight,
				caseMenuWellSize,
				caseDesktopView,
				s3: S3,
			}),
			...buildTrailingDatabasesTileLandsFirstCases({
				caseDatabaseLayouts,
				paintWidth,
				tab,
				caseDesktopView,
				visit,
				page,
				caseDatabaseGroupCount,
			}),
		);
};
