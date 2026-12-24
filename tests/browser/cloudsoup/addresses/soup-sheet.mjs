// Measure the accepted Cloud Soup sheet on the Databases area and Aurora card.
import assert from "node:assert/strict";

const AREA = "databases/index.html";
const CARD = "databases/amazon-aurora/index.html";
const LONG_SOURCE_CARDS = [
	"storage/amazon-s3/index.html",
	"networking/aws-direct-connect/index.html",
	"compute/amazon-ec2-auto-scaling/index.html",
];
const AREA_TITLES = [
	"networking",
	"management",
	"application-integration",
	"business-applications",
	"compute",
];
const LOAD_BALANCING = "networking/elastic-load-balancing/index.html";
const WORKSPACES = "business-applications/amazon-workspaces/index.html";
const PHONE_AREA_TYPE = 36;
const SUBPIXEL = 1;
const GROUP_PLATES = [
	"rgb(42, 110, 0)",
	"rgb(255, 212, 0)",
	"rgb(31, 109, 194)",
	"rgb(196, 55, 26)",
];
const AURORA_PRICING = "https://aws.amazon.com/rds/aurora/pricing/";
const KIND_PLATES = [
	GROUP_PLATES[0],
	GROUP_PLATES[2],
	GROUP_PLATES[3],
	GROUP_PLATES[1],
];
const KIND_LIGHT = [
	"rgb(205, 229, 180)",
	"rgb(188, 217, 245)",
	"rgb(251, 214, 204)",
	"rgb(255, 241, 160)",
];
const INK = "rgb(16, 19, 28)";
const PAPER = "rgb(255, 255, 255)";
const MIN_CONTRAST = 4.5;
const PHONE_WIDTH = 360;
const FOOT_GAPS = [4, 4, 4];
// a panel that closes with its Search the web button leaves one step less: the button's own space makes up the reading gap
const HEADING_GAPS = {
	panelToPanel: 48,
	afterWebSearch: 32,
	kindToSub: 24,
	subToItem: 12,
};
const TYPE = { body: 16, item: 18, subheading: 22 };
const SOURCE_TOLERANCE = 1;
const CONTROL_SIZE = {
	well: 24,
	menuIcon: 20,
	menuWell: 26,
	menuRadius: 6,
	button: 44,
	leading: 24,
	outline: 3,
};
const TABLE_PADDING = { block: 12, inline: 16 };
const KIND_COUNT = 4;

const measureSoupSheet = (tolerance) => {
	const find = (selector) => document.querySelector(selector);
	const all = (selector) => [...document.querySelectorAll(selector)];
	const style = (node, pseudo) => getComputedStyle(node, pseudo);
	const box = (node) => node.getBoundingClientRect();
	const rect = (node) => {
		if (!node) return null;
		const { x, y, width, height } = box(node);
		return { x, y, width, height };
	};
	const px = (node, property) => parseFloat(style(node)[property]);
	const paint = (node) => [style(node).backgroundColor, style(node).color];
	const middle = (node) => box(node).top + box(node).height / 2;
	const gap = (first, second) => box(second).top - box(first).bottom;
	const contrast = ([ground, words]) => {
		const RGB_CHANNELS = 3;
		const CHANNEL_MAX = 255;
		const GAMMA_THRESHOLD = 0.04045;
		const GAMMA_OFFSET = 0.055;
		const GAMMA_DIVISOR = 1.055;
		const LINEAR_DIVISOR = 12.92;
		const GAMMA = 2.4;
		const LUMINANCE_SHARE = [0.2126, 0.7152, 0.0722];
		const CONTRAST_OFFSET = 0.05;
		const luminance = (color) => {
			const channels = color
				.match(/\d+/g)
				.slice(0, RGB_CHANNELS)
				.map((value) => {
					const channel = Number(value) / CHANNEL_MAX;
					return channel <= GAMMA_THRESHOLD
						? channel / LINEAR_DIVISOR
						: ((channel + GAMMA_OFFSET) / GAMMA_DIVISOR) ** GAMMA;
				});
			return channels.reduce(
				(sum, channel, index) => sum + channel * LUMINANCE_SHARE[index],
				0,
			);
		};
		const [bright, dark] = [luminance(ground), luminance(words)].sort(
			(a, b) => b - a,
		);
		return (bright + CONTRAST_OFFSET) / (dark + CONTRAST_OFFSET);
	};
	const tiles = all(".ov-grp").map((tile) => ({
		paint: paint(tile),
		size: rect(tile),
		contrast: Math.min(
			...[
				tile,
				...tile.querySelectorAll("h3, .group-question, .ov-name, .st"),
			].map((node) =>
				contrast([style(tile).backgroundColor, style(node).color]),
			),
		),
	}));
	const sideRows = all(".side .go").map((link) => {
		const well = link.querySelector(".well");
		const icon = well.querySelector(":is(img, .letter-tile-face)");
		return {
			height: box(link).height,
			well: rect(well),
			icon: rect(icon),
			radius: px(well, "borderRadius"),
			ground: style(well).backgroundColor,
			rowMiddle: middle(link),
			opacity: style(icon).opacity,
		};
	});
	const tabs = all(".marks a").map((tab) => ({
		size: rect(tab),
		paint: paint(tab),
		leading: px(tab, "lineHeight"),
		outline: px(tab, "outlineWidth"),
		offset: px(tab, "outlineOffset"),
		current: tab.hasAttribute("aria-current"),
	}));
	const kinds = all(".panel").map((panel) => {
		const head = panel.querySelector(".kind-head h2");
		const glyph = head.querySelector(".mark");
		const sub = [...panel.querySelectorAll(".sec-head > :is(h3,h5)")];
		return {
			paint: paint(head),
			contrast: contrast(paint(head)),
			sub: sub.map(paint),
			subContrast: sub.map((heading) => contrast(paint(heading))),
			well: rect(glyph),
			border: px(glyph, "borderTopWidth"),
			glyphOutline: style(glyph, "::before").outlineStyle,
			glyphShadow: style(glyph, "::before").boxShadow,
			decorative:
				glyph.getAttribute("aria-hidden") === "true" &&
				head.textContent.trim().length > 0,
			wellPaint: style(glyph).backgroundColor,
		};
	});
	const title = find(".svc-head .plate");
	const group = find(".soup-tabs");
	const headingMarks = all(".soup-svc .section-source").length;
	const webSearches = all("[data-web-search]").map((link) => ({
		contrast: contrast(paint(link)),
		last: link === link.closest(".sec").lastElementChild,
	}));
	const rows = all(".source-list-link").map((link, index) => {
		const label = link.querySelector(".source-address");
		const item = link.closest("li");
		const range = document.createRange();
		const fragments = (element) => {
			if (!element) return [];
			const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			const boxes = [];
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				range.selectNodeContents(node);
				boxes.push(
					...[...range.getClientRects()].filter(
						(fragment) => fragment.width && fragment.height,
					),
				);
			}
			return boxes;
		};
		const visible = fragments(label);
		const glyph = box(link.querySelector("svg"));
		const glyphCentre = glyph.top + glyph.height / 2;
		const bounds = box(link);
		const markerStyle = style(item, "::before");
		const marker = document.createElement("span");
		marker.style.cssText =
			"position:absolute;white-space:nowrap;font:inherit;font-variant-numeric:tabular-nums";
		marker.textContent = index + 1 + ")";
		item.append(marker);
		const markerWidth = box(marker).width;
		marker.remove();
		const listGap = document.createElement("span");
		listGap.style.cssText = "position:absolute;width:var(--list-gap)";
		item.append(listGap);
		const expectedGap = box(listGap).width;
		listGap.remove();
		const numberColumn = parseFloat(style(item).gridTemplateColumns);
		return {
			text: label.textContent,
			href: link.href,
			target: link.target,
			lines: new Set(visible.map((fragment) => fragment.top)).size,
			height: bounds.height,
			leading: px(label, "lineHeight"),
			fits: visible.every(
				(fragment) =>
					fragment.left >= bounds.left - tolerance &&
					fragment.right <= bounds.right + tolerance,
			),
			glyphFits:
				glyphCentre >= bounds.top &&
				glyphCentre <= bounds.bottom &&
				glyph.right <= bounds.right + tolerance,
			markerWidth,
			numberColumn,
			usesCounter: markerStyle.content.includes("counter(source)"),
			markerGap: bounds.left - box(item).left - numberColumn,
			expectedGap,
			type: px(label, "fontSize"),
			weight: style(label).fontWeight,
		};
	});
	const panelGaps = all(".panel > .kind-head").flatMap((head) =>
		head.nextElementSibling ? [gap(head, head.nextElementSibling)] : [],
	);
	const betweenPanels = all(".col-main > .panel + :is(.panel, .facts)").map(
		(panel) => {
			const previous = panel.previousElementSibling;
			return {
				gap: gap(previous, panel),
				endsInWebSearch:
					previous.dataset.kind !== "choose" &&
					Boolean(
						previous.querySelector(
							":scope > .sec:last-child > .web-search-mark",
						),
					),
			};
		},
	);
	const subGaps = all(".panel .sec-head").flatMap((head) =>
		head.nextElementSibling ? [gap(head, head.nextElementSibling)] : [],
	);
	const table = all("table.cmp").map((table) => ({
		stacked: style(table.tHead).position === "absolute",
		cells: [...table.querySelectorAll("th, td")].map((cell) => [
			style(cell).textAlign,
			px(cell, "paddingTop"),
			px(cell, "paddingLeft"),
		]),
		links: table.querySelectorAll("a[href]").length,
	}));
	const facts = find(".facts");
	const foot = find(".ft-in");
	const scene = find(".ft-scene");
	const page = document.documentElement;
	return {
		width: innerWidth,
		scrollWidth: page.scrollWidth,
		sideRows,
		tiles,
		kinds,
		tabs,
		headingMarks,
		webSearches,
		rows,
		title: title && { paint: paint(title), contrast: contrast(paint(title)) },
		group: group && {
			paint: paint(group),
			radius: px(group, "borderTopLeftRadius"),
			height: box(group).height,
			contrast: contrast(paint(group)),
		},
		panelGaps,
		betweenPanels,
		subGaps,
		table,
		facts: facts && {
			edge: px(facts, "borderTopWidth"),
			tracks: style(find(".figs")).gridTemplateColumns.split(" ").length,
			size: [".facts h3", ".facts .pair-nm", ".fig-val"].map((selector) =>
				px(find(selector), "fontSize"),
			),
		},
		foot: foot && [
			px(scene, "paddingTop"),
			px(foot, "paddingTop"),
			px(foot, "rowGap"),
		],
	};
};

export const soupSheetCases = ({ visit, page }) => {
	const measure = async (address = CARD) => {
		await visit(address);
		return page.read(measureSoupSheet, SUBPIXEL);
	};
	return [
		{
			name: "P1 and M3 the overview tiles keep their cycle and the card title keeps its plate colour",
			async run() {
				const { tiles } = await measure(AREA);
				assert.deepEqual(
					tiles.map((tile) => tile.paint[0]),
					GROUP_PLATES,
				);
				assert.ok(tiles.every((tile) => tile.contrast >= MIN_CONTRAST));
				const { title } = await measure();
				assert.deepEqual(title.paint, [GROUP_PLATES[0], PAPER]);
			},
		},
		{
			name: "AR.02 P2 the group subheading stands in an ink pill with words that read on it",
			async run() {
				const { group } = await measure();
				assert.deepEqual(group.paint, [INK, PAPER]);
				assert.ok(
					group.radius >= group.height / 2,
					"the ink ground has pill ends",
				);
				assert.ok(group.contrast >= MIN_CONTRAST);
			},
		},
		{
			name: "P3 P4 P5 the kinds use the same plates and unoutlined glyph wells, with light subheadings",
			async run() {
				const { kinds, tabs } = await measure();
				assert.deepEqual(
					kinds.map((kind) => kind.paint[0]),
					KIND_PLATES,
				);
				assert.deepEqual(
					tabs.map((tab) => tab.paint),
					kinds.map((kind) => kind.paint),
				);
				assert.deepEqual(kinds[1].paint, [GROUP_PLATES[2], PAPER]);
				kinds.forEach((kind, index) => {
					assert.deepEqual(
						[kind.border, kind.glyphOutline, kind.glyphShadow],
						[0, "none", "none"],
					);
					assert.equal(kind.well.width, CONTROL_SIZE.well);
					// the kind's mark stands beside its word and repeats it, so it is decorative: every mark keeps the same white well,
					// the Cost diamond included, with no dark plate or outline (the owners' word)
					assert.ok(
						kind.contrast >= MIN_CONTRAST &&
							kind.decorative &&
							kind.wellPaint === PAPER,
					);
					assert.ok(
						kind.sub.every(
							([ground, text]) => ground === KIND_LIGHT[index] && text === INK,
						),
					);
					assert.ok(kind.subContrast.every((ratio) => ratio >= MIN_CONTRAST));
				});
			},
		},
		{
			name: "SM.03 D03 menu-icon the 20 px artwork sits in a tinted 26 px well in each 44 px row",
			async run() {
				const { sideRows } = await measure(CARD + "?drawer=open");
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
							CONTROL_SIZE.menuIcon,
							CONTROL_SIZE.menuIcon,
							CONTROL_SIZE.menuWell,
							CONTROL_SIZE.menuWell,
							CONTROL_SIZE.button,
							CONTROL_SIZE.menuRadius,
						],
					);
					assert.ok(ground !== PAPER && ground !== "rgba(0, 0, 0, 0)");
					assert.equal(opacity, "1");
					assert.ok(Math.abs(well.y + well.height / 2 - rowMiddle) <= SUBPIXEL);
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
			name: "M4a the 224 px menu keeps its masthead inside the desktop column",
			async run() {
				await visit(CARD);
				const overflows = await page.read(() => {
					const mast = document.querySelector(
						".side-column-top .masthead-card",
					);
					return mast && mast.scrollWidth > mast.clientWidth;
				});
				assert.ok(!overflows);
			},
		},
		{
			name: "SM.02 D02 R11 card headings are plain and Search the web ends its section",
			async run() {
				const { headingMarks, webSearches } = await measure();
				assert.equal(headingMarks, 0);
				assert.ok(webSearches.length > 0);
				assert.ok(
					webSearches.every(
						(mark) => mark.last && mark.contrast >= MIN_CONTRAST,
					),
				);
			},
		},
		{
			name: "F4 SM.03 D04 FR.20 and FR.21 full source addresses wrap inside their numbered rows",
			async run() {
				for (const address of [CARD, ...LONG_SOURCE_CARDS]) {
					const { rows } = await measure(address);
					if (address === CARD) {
						assert.equal(
							rows.filter((row) => row.href === AURORA_PRICING).length,
							1,
						);
					}
					assert.ok(rows.length > 0);
					assert.equal(new Set(rows.map((row) => row.text)).size, rows.length);
					for (const row of rows) {
						assert.equal(row.text, row.href);
						assert.ok(row.fits && row.glyphFits, row.text);
						assert.ok(
							row.usesCounter &&
								Math.abs(row.numberColumn - row.markerWidth) <=
									SOURCE_TOLERANCE,
							row.text,
						);
						assert.ok(
							Math.abs(row.markerGap - row.expectedGap) <= SOURCE_TOLERANCE,
							row.text,
						);
						assert.deepEqual(
							[row.target, row.type, row.weight],
							["_blank", TYPE.body, "400"],
						);
					}
				}
			},
		},
		{
			name: "R2 area titles fit the phone plate without a mid-word break",
			async run() {
				for (const area of AREA_TITLES) {
					await visit(area + "/index.html");
					const result = await page.read((phoneWidth) => {
						if (innerWidth !== phoneWidth) return null;
						const title = document.querySelector(".ov-head h2");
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
					}, PHONE_WIDTH);
					if (result) {
						assert.equal(result.fontSize, PHONE_AREA_TYPE, area);
						assert.ok(result.words.every(Boolean), area);
					}
				}
			},
		},
		{
			name: "R3 and R13 service names in running text have no inline jumps",
			async run() {
				// The first beta mend (302b1e88) keeps the words and removes the in-text jumps.
				for (const address of [
					"migration/aws-transform/index.html",
					"storage/amazon-efs/index.html",
				]) {
					await visit(address);
					const runningLinks = await page.read(() =>
						[...document.querySelectorAll("a.to")].map(
							(link) => link.textContent,
						),
					);
					assert.deepEqual(runningLinks, [], address);
				}
			},
		},
		{
			name: "R15 the group heading overlaps the title plate and fits complete words at 360",
			async run() {
				for (const address of [
					CARD,
					"developer-tools/aws-cloudformation/index.html",
					LOAD_BALANCING,
					WORKSPACES,
				]) {
					await visit(address);
					const result = await page.read((phoneWidth) => {
						const source = document
							.querySelector(".svc-head .plate")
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
						const broken = [...text.data.matchAll(/[^\s-]+/g)].flatMap(
							(word) => {
								range.setStart(text, word.index);
								range.setEnd(text, word.index + word[0].length);
								return range.getClientRects().length > 1 ? [word[0]] : [];
							},
						);
						return { overlap, broken };
					}, PHONE_WIDTH);
					assert.deepEqual(result, { overlap: true, broken: [] }, address);
				}
			},
		},
		{
			name: "R4 the multi-line retirement source stays below the ordinary button height",
			async run() {
				await visit(WORKSPACES);
				const height = await page.read(
					() =>
						document
							.querySelector(
								"#amazon-workspaces--closing-workspaces-pcoip-web-access .source-link",
							)
							.getBoundingClientRect().height,
				);
				assert.ok(height > 0 && height < CONTROL_SIZE.button, String(height));
			},
		},
		{
			name: "R12 the sound switch uses the family control face and About uses the Soup Button face",
			async run() {
				await visit(CARD);
				const result = await page.read(() => {
					const sound = document.querySelector(".fam-sound");
					const icon = sound.querySelector("svg:not([style])");
					const switchFace = getComputedStyle(sound, "::before");
					const about = document.querySelector(".ft-about .press-face");
					return {
						hit: sound.getBoundingClientRect().height,
						icon: parseFloat(getComputedStyle(icon).inlineSize),
						switchRim: switchFace.borderTopWidth,
						switchShadow: switchFace.boxShadow,
						aboutShadow: getComputedStyle(about).boxShadow,
					};
				});
				assert.deepEqual(result, {
					hit: CONTROL_SIZE.button,
					icon: CONTROL_SIZE.well,
					switchRim: "0px",
					switchShadow: "none",
					aboutShadow: INK + " 0px 0px 0px 3px inset",
				});
			},
		},
		{
			name: "B1 Buttons, Marks and the search Field carry an ink rim and block",
			async run() {
				await visit(CARD);
				const controls = await page.read(() => {
					const element = (selector) => document.querySelector(selector);
					const style = (selector, pseudo) =>
						getComputedStyle(element(selector), pseudo);
					const press = (selector) => {
						const face = style(selector + " .press-face");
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
						service: press(".ft-about"),
						mark: [mark?.borderTopWidth, mark?.boxShadow],
						field: [
							style(".find .field", "::before").borderTopWidth,
							field.boxShadow,
						],
					};
				});
				for (const control of [controls.service]) {
					assert.equal(control.block, INK);
					assert.ok(
						control.shadow.includes(INK) &&
							control.height >= CONTROL_SIZE.button &&
							control.leading >= CONTROL_SIZE.leading,
					);
				}
				assert.equal(controls.mark[0], "3px");
				assert.equal(controls.field[0], "3px");
				assert.ok(
					controls.mark[1].includes(INK) && controls.field[1].includes(INK),
				);
			},
		},
		{
			name: "T1 and T2 the table shares padding and alignment and Facts uses section typography",
			async run() {
				const { table, facts, width } = await measure();
				assert.ok(table.length > 0);
				assert.ok(
					table.every(
						(table) =>
							table.links === 0 && table.stacked === (width === PHONE_WIDTH),
					),
				);
				assert.ok(
					table
						.flatMap((table) => table.cells)
						.every(
							([align, top, left]) =>
								align === "start" &&
								top === TABLE_PADDING.block &&
								left === TABLE_PADDING.inline,
						),
				);
				assert.deepEqual(facts, {
					edge: 0,
					tracks: width === PHONE_WIDTH ? 1 : 2,
					size: [TYPE.subheading, TYPE.item, TYPE.body],
				});
			},
		},
		{
			name: "SM.03 D11 G1 and G2 panels leave 48 px, kind headings 24 px and subheadings 12 px",
			async run() {
				const { panelGaps, betweenPanels, subGaps, foot } = await measure();
				assert.ok(betweenPanels.length > 0);
				const wrongGaps = betweenPanels.filter(
					({ gap, endsInWebSearch }) =>
						Math.abs(
							gap -
								(endsInWebSearch
									? HEADING_GAPS.afterWebSearch
									: HEADING_GAPS.panelToPanel),
						) > SUBPIXEL,
				);
				assert.deepEqual(wrongGaps, []);
				assert.ok(
					panelGaps.length > 0 &&
						panelGaps.every(
							(gap) => Math.abs(gap - HEADING_GAPS.kindToSub) <= 1,
						),
				);
				assert.ok(
					subGaps.length > 0 &&
						subGaps.every((gap) => Math.abs(gap - HEADING_GAPS.subToItem) <= 1),
				);
				assert.deepEqual(foot, FOOT_GAPS);
			},
		},
		{
			name: "N1 the current tab outline stays inside its tab, and N3 the viewport fits",
			async run() {
				const { tabs, width, scrollWidth } = await measure(
					CARD + "#amazon-aurora--parts",
				);
				assert.equal(scrollWidth, width);
				assert.equal(tabs.length, KIND_COUNT);
				assert.ok(
					tabs.every(
						(tab) => tab.size.x >= 0 && tab.size.x + tab.size.width <= width,
					),
				);
				const [current] = tabs.filter((tab) => tab.current);
				assert.ok(
					current &&
						current.outline === CONTROL_SIZE.outline &&
						current.outline + current.offset <= 0,
				);
			},
		},
	];
};
