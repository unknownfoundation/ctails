import assert from "node:assert/strict";

export const buildSoupSheetPlateAndSourceCases = ({
	measure,
	area: caseArea,
	groupPlates: caseGroupPlates,
	minContrast: caseMinContrast,
	paper: casePaper,
	ink: caseInk,
	kindPlates: caseKindPlates,
	controlSize: caseControlSize,
	kindLight: caseKindLight,
	card: caseCard,
	subpixel: caseSubpixel,
	visit,
	page,
	longSourceCards: caseLongSourceCards,
	sourceTolerance: caseSourceTolerance,
	type: caseType,
}) => [
	{
		name: "the overview tiles keep their cycle and the card title keeps its plate colour",
		async run() {
			const { tiles } = await measure(caseArea);
			assert.deepEqual(
				tiles.map((tile) => tile.paint[0]),
				caseGroupPlates,
			);
			assert.ok(tiles.every((tile) => tile.contrast >= caseMinContrast));
			const { title } = await measure();
			assert.deepEqual(title.paint, [caseGroupPlates[0], casePaper]);
		},
	},
	{
		name: "the group subheading stands in an ink pill with words that read on it",
		async run() {
			const { group } = await measure();
			assert.deepEqual(group.paint, [caseInk, casePaper]);
			assert.ok(
				group.radius >= group.height / 2,
				"the ink ground has pill ends",
			);
			assert.ok(group.contrast >= caseMinContrast);
		},
	},
	{
		name: "the kinds use the same plates and unoutlined glyph wells, with light subheadings",
		async run() {
			const { kinds, tabs } = await measure();
			assert.deepEqual(
				kinds.map((kind) => kind.paint[0]),
				caseKindPlates,
			);
			assert.deepEqual(
				tabs.map((tab) => tab.paint),
				kinds.map((kind) => kind.paint),
			);
			assert.deepEqual(kinds[1].paint, [caseGroupPlates[2], casePaper]);
			kinds.forEach((kind, index) => {
				assert.deepEqual(
					[kind.border, kind.glyphOutline, kind.glyphShadow],
					[0, "none", "none"],
				);
				assert.equal(kind.well.width, caseControlSize.well);
				// the kind's mark stands beside its word and repeats it, so it is decorative: every mark keeps the same white well,
				// the Cost diamond included, with no dark plate or outline (the owners' word)
				assert.ok(
					kind.contrast >= caseMinContrast &&
						kind.decorative &&
						kind.wellPaint === casePaper,
				);
				assert.ok(
					kind.sub.every(
						([ground, text]) =>
							ground === caseKindLight[index] && text === caseInk,
					),
				);
				assert.ok(kind.subContrast.every((ratio) => ratio >= caseMinContrast));
			});
		},
	},
	{
		name: "menu-icon the 20 px artwork sits in a tinted 26 px well in each 44 px row",
		async run() {
			const { sideRows } = await measure(`${caseCard}?drawer=open`);
			assert.ok(sideRows.length > 0);
			for (const {
				icon,
				well,
				height,
				radius,
				ground,
				rowMiddle,
				opacity,
			} of sideRows) {
				assert.deepEqual(
					[icon.width, icon.height, well.width, well.height, height, radius],
					[
						caseControlSize.menuIcon,
						caseControlSize.menuIcon,
						caseControlSize.menuWell,
						caseControlSize.menuWell,
						caseControlSize.button,
						caseControlSize.menuRadius,
					],
				);
				assert.ok(ground !== casePaper && ground !== "rgba(0, 0, 0, 0)");
				assert.equal(opacity, "1");
				assert.ok(
					Math.abs(well.y + well.height / 2 - rowMiddle) <= caseSubpixel,
				);
				assert.ok(
					icon.x >= well.x &&
						icon.y >= well.y &&
						icon.x + icon.width <= well.x + well.width &&
						icon.y + icon.height <= well.y + well.height,
				);
			}
		},
	},
	{
		name: "the 224 px menu keeps its masthead inside the desktop column",
		async run() {
			await visit(caseCard);
			const overflows = await page.read(() => {
				const mast = document.querySelector(".side-column-top .masthead-card");
				return mast && mast.scrollWidth > mast.clientWidth;
			});
			assert.ok(!overflows);
		},
	},
	{
		name: "Search the web text has enough contrast on the rendered card",
		async run() {
			const { webSearches } = await measure();
			assert.ok(webSearches.length > 0);
			assert.ok(webSearches.every((mark) => mark.contrast >= caseMinContrast));
		},
	},
	{
		name: "Full source addresses wrap inside their numbered rows",
		async run() {
			for (const address of [caseCard, ...caseLongSourceCards]) {
				const { rows } = await measure(address);
				assert.ok(rows.length > 0);
				for (const row of rows) {
					assert.ok(row.fits && row.glyphFits, row.text);
					assert.ok(
						row.usesCounter &&
							Math.abs(row.numberColumn - row.markerWidth) <=
								caseSourceTolerance,
						row.text,
					);
					assert.ok(
						Math.abs(row.markerGap - row.expectedGap) <= caseSourceTolerance,
						row.text,
					);
					assert.deepEqual([row.type, row.weight], [caseType.body, "400"]);
				}
			}
		},
	},
];
