import assert from "node:assert/strict";

const buildAreaTitlesFitPhonePlateCases = ({
	caseAreaTitles,
	visit,
	page,
	casePhoneWidth,
	casePhoneAreaType,
	caseCard,
	caseLoadBalancing,
	caseWorkspaces,
	caseControlSize,
}) => [
	{
		name: "area titles fit the phone plate without a mid-word break",
		async run() {
			for (const area of caseAreaTitles) {
				await visit(`${area}/index.html`);
				const result = await page.read((phoneWidth) => {
					if (innerWidth !== phoneWidth) return null;
					const title = document.querySelector(".overview-head h2");
					const plate = title.closest(".plate").getBoundingClientRect();
					const text = title.firstChild;
					const range = document.createRange();
					const fontSize = parseFloat(getComputedStyle(title).fontSize);
					return {
						fontSize,
						words: [...text.data.matchAll(/[^\s-]+/g)].map((word) => {
							range.setStart(text, word.index);
							range.setEnd(text, word.index + word[0].length);
							const [box, ...others] = range.getClientRects();
							return (
								box.left >= plate.left &&
								box.right <= plate.right &&
								!others.length
							);
						}),
					};
				}, casePhoneWidth);
				if (result) {
					assert.equal(result.fontSize, casePhoneAreaType, area);
					assert.ok(result.words.every(Boolean), area);
				}
			}
		},
	},
	{
		name: "the group heading overlaps the title plate and fits complete words at 360",
		async run() {
			for (const address of [
				caseCard,
				"developer-tools/aws-cloudformation/index.html",
				caseLoadBalancing,
				caseWorkspaces,
			]) {
				await visit(address);
				const result = await page.read((phoneWidth) => {
					const source = document
						.querySelector(".service-head .plate")
						.getBoundingClientRect();
					const groupLink = document.querySelector(".soup-tabs");
					const group = groupLink.getBoundingClientRect();
					const overlap =
						Math.min(source.right, group.right) >
							Math.max(source.left, group.left) &&
						Math.min(source.bottom, group.bottom) >
							Math.max(source.top, group.top);
					if (innerWidth !== phoneWidth) return { overlap, broken: [] };
					const range = document.createRange();
					const text = groupLink.firstChild;
					const broken = [...text.data.matchAll(/[^\s-]+/g)].flatMap((word) => {
						range.setStart(text, word.index);
						range.setEnd(text, word.index + word[0].length);
						return range.getClientRects().length > 1 ? [word[0]] : [];
					});
					return { overlap, broken };
				}, casePhoneWidth);
				assert.deepEqual(result, { overlap: true, broken: [] }, address);
			}
		},
	},
	{
		name: "the multi-line retirement source stays below the ordinary button height",
		async run() {
			await visit(caseWorkspaces);
			const height = await page.read(
				() =>
					document
						.querySelector(
							"#amazon-workspaces--closing-workspaces-pcoip-web-access .source-link",
						)
						.getBoundingClientRect().height,
			);
			assert.ok(height > 0 && height < caseControlSize.button, String(height));
		},
	},
];

const buildSoundSwitchUsesFamilyControlCases = ({
	visit,
	caseCard,
	page,
	caseControlSize,
	caseInk,
	measure,
	casePhoneWidth,
	caseTablePadding,
	caseType,
}) => [
	{
		name: "the sound switch uses the family control face and About uses the Soup Button face",
		async run() {
			await visit(caseCard);
			const result = await page.read(() => {
				const sound = document.querySelector(".fam-sound");
				const icon = sound.querySelector("svg:not([style])");
				const switchFace = getComputedStyle(sound, "::before");
				const about = document.querySelector(".foot-about .press-face");
				return {
					hit: sound.getBoundingClientRect().height,
					icon: parseFloat(getComputedStyle(icon).inlineSize),
					switchRim: switchFace.borderTopWidth,
					switchShadow: switchFace.boxShadow,
					aboutShadow: getComputedStyle(about).boxShadow,
				};
			});
			assert.deepEqual(result, {
				hit: caseControlSize.button,
				icon: caseControlSize.well,
				switchRim: "0px",
				switchShadow: "none",
				aboutShadow: `${caseInk} 0px 0px 0px 3px inset`,
			});
		},
	},
	{
		name: "Buttons and the search Field carry an ink block and Marks keep a quiet rim",
		async run() {
			await visit(caseCard);
			const controls = await page.read(() => {
				const element = (selector) => document.querySelector(selector);
				const style = (selector, pseudo) =>
					getComputedStyle(element(selector), pseudo);
				const press = (selector) => {
					const face = style(`${selector} .press-face`);
					return {
						shadow: face.boxShadow,
						block: style(selector, "::before").backgroundColor,
						leading: parseFloat(face.lineHeight),
						height: parseFloat(face.minBlockSize),
					};
				};
				const mark = style(".web-search-mark");
				const field = style(".find .field");
				return {
					service: press(".foot-about"),
					mark: [mark?.borderTopWidth, mark?.boxShadow],
					field: [
						style(".find .field", "::before").borderTopWidth,
						field.boxShadow,
					],
				};
			});
			for (const control of [controls.service]) {
				assert.equal(control.block, caseInk);
				assert.ok(
					control.shadow.includes(caseInk) &&
						control.height >= caseControlSize.button &&
						control.leading === caseControlSize.leading,
				);
			}
			assert.equal(controls.mark[0], "0px");
			assert.equal(controls.field[0], "3px");
			assert.equal(controls.mark[1], `${caseInk} 0px 0px 0px 1px inset`);
			assert.ok(
				controls.mark[1].includes(caseInk) &&
					controls.field[1].includes(caseInk),
			);
		},
	},
	{
		name: "the table shares padding and alignment and Facts uses section typography",
		async run() {
			const { table, facts, width } = await measure();
			assert.ok(table.length > 0);
			assert.ok(
				table.every(
					(currentTable) => currentTable.stacked === (width === casePhoneWidth),
				),
			);
			assert.ok(
				table
					.flatMap((currentTable) => currentTable.cells)
					.every(
						([align, top, left]) =>
							align === "start" &&
							top === caseTablePadding.block &&
							left === caseTablePadding.inline,
					),
			);
			assert.deepEqual(facts, {
				edge: 0,
				tracks: width === casePhoneWidth ? 1 : 2,
				size: [caseType.subheading, caseType.item, caseType.body],
			});
		},
	},
];

const buildPanelsLeavePxKindHeadingsCases = ({
	measure,
	caseHeadingGaps,
	caseSubpixel,
	caseFootGaps,
	caseCard,
	caseKindCount,
	caseControlSize,
}) => [
	{
		name: "panels leave 48 px, kind headings 24 px and subheadings 12 px",
		async run() {
			const { panelGaps, betweenPanels, subGaps, foot } = await measure();
			assert.ok(betweenPanels.length > 0);
			const wrongGaps = betweenPanels.filter(
				({ gap, endsInWebSearch }) =>
					Math.abs(
						gap -
							(endsInWebSearch
								? caseHeadingGaps.afterWebSearch
								: caseHeadingGaps.panelToPanel),
					) > caseSubpixel,
			);
			assert.deepEqual(wrongGaps, []);
			assert.ok(
				panelGaps.length > 0 &&
					panelGaps.every(
						(gap) => Math.abs(gap - caseHeadingGaps.kindToSub) <= 1,
					),
			);
			assert.ok(
				subGaps.length > 0 &&
					subGaps.every(
						(gap) => Math.abs(gap - caseHeadingGaps.subToItem) <= 1,
					),
			);
			assert.deepEqual(foot, caseFootGaps);
		},
	},
	{
		name: "the current tab outline stays inside its tab, and the viewport fits",
		async run() {
			const { tabs, width, scrollWidth } = await measure(
				`${caseCard}#amazon-aurora--parts`,
			);
			assert.equal(scrollWidth, width);
			assert.equal(tabs.length, caseKindCount);
			assert.ok(
				tabs.every(
					(tab) => tab.size.x >= 0 && tab.size.x + tab.size.width <= width,
				),
			);
			const [current] = tabs.filter((tab) => tab.current);
			assert.ok(
				current &&
					current.outline === caseControlSize.outline &&
					current.outline + current.offset <= 0,
			);
		},
	},
];

export const buildSoupSheetSpacingAndControlCases = ({
	areaTitles: caseAreaTitles,
	visit,
	page,
	phoneWidth: casePhoneWidth,
	phoneAreaType: casePhoneAreaType,
	card: caseCard,
	loadBalancing: caseLoadBalancing,
	workspaces: caseWorkspaces,
	controlSize: caseControlSize,
	ink: caseInk,
	measure,
	tablePadding: caseTablePadding,
	type: caseType,
	headingGaps: caseHeadingGaps,
	subpixel: caseSubpixel,
	footGaps: caseFootGaps,
	kindCount: caseKindCount,
}) => [
	...buildAreaTitlesFitPhonePlateCases({
		caseAreaTitles,
		visit,
		page,
		casePhoneWidth,
		casePhoneAreaType,
		caseCard,
		caseLoadBalancing,
		caseWorkspaces,
		caseControlSize,
	}),
	...buildSoundSwitchUsesFamilyControlCases({
		visit,
		caseCard,
		page,
		caseControlSize,
		caseInk,
		measure,
		casePhoneWidth,
		caseTablePadding,
		caseType,
	}),
	...buildPanelsLeavePxKindHeadingsCases({
		measure,
		caseHeadingGaps,
		caseSubpixel,
		caseFootGaps,
		caseCard,
		caseKindCount,
		caseControlSize,
	}),
];
