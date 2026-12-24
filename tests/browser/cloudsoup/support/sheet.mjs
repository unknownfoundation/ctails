// Measure the accepted Cloud Soup sheet on the Databases area and Aurora card.

import { buildSoupSheetPlateAndSourceCases } from "./build-soup-sheet-plate-and-source-cases.mjs";
import { buildSoupSheetSpacingAndControlCases } from "./build-soup-sheet-spacing-and-control-cases.mjs";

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

const FOOT_GAPS = [4, 12, 4];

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
	leading: 20,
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
	const calculateTokenPixels = (node, property) =>
		parseFloat(style(node)[property]);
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
	const tiles = all(".overview-group").map((tile) => ({
		paint: paint(tile),
		size: rect(tile),
		contrast: Math.min(
			...[
				tile,
				...tile.querySelectorAll(
					"h3, .group-question, .overview-service-link, .status-mark",
				),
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
			radius: calculateTokenPixels(well, "borderRadius"),
			ground: style(well).backgroundColor,
			rowMiddle: middle(link),
			opacity: style(icon).opacity,
		};
	});
	const tabs = all(".marks a").map((tab) => ({
		size: rect(tab),
		paint: paint(tab),
		leading: calculateTokenPixels(tab, "lineHeight"),
		outline: calculateTokenPixels(tab, "outlineWidth"),
		offset: calculateTokenPixels(tab, "outlineOffset"),
		current: tab.hasAttribute("aria-current"),
	}));
	const kinds = all(".panel").map((panel) => {
		const head = panel.querySelector(".kind-head h2");
		const glyph = head.querySelector(".mark");
		const sub = [...panel.querySelectorAll(".section-head > :is(h3,h5)")];
		return {
			paint: paint(head),
			contrast: contrast(paint(head)),
			sub: sub.map(paint),
			subContrast: sub.map((heading) => contrast(paint(heading))),
			well: rect(glyph),
			border: calculateTokenPixels(glyph, "borderTopWidth"),
			glyphOutline: style(glyph, "::before").outlineStyle,
			glyphShadow: style(glyph, "::before").boxShadow,
			decorative:
				glyph.getAttribute("aria-hidden") === "true" &&
				head.textContent.trim().length > 0,
			wellPaint: style(glyph).backgroundColor,
		};
	});
	const title = find(".service-head .plate");
	const group = find(".soup-tabs");
	const webSearches = all("[data-web-search]").map((link) => ({
		contrast: contrast(paint(link)),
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
		marker.textContent = `${index + 1})`;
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
			lines: new Set(visible.map((fragment) => fragment.top)).size,
			height: bounds.height,
			leading: calculateTokenPixels(label, "lineHeight"),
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
			type: calculateTokenPixels(label, "fontSize"),
			weight: style(label).fontWeight,
		};
	});
	const panelGaps = all(".panel > .kind-head").flatMap((head) =>
		head.nextElementSibling ? [gap(head, head.nextElementSibling)] : [],
	);
	const betweenPanels = all(".column-main > .panel + :is(.panel, .facts)").map(
		(panel) => {
			const previous = panel.previousElementSibling;
			return {
				gap: gap(previous, panel),
				endsInWebSearch:
					previous.dataset.kind !== "choose" &&
					Boolean(
						previous.querySelector(
							":scope > .section:last-child > .web-search-mark",
						),
					),
			};
		},
	);
	const subGaps = all(".panel .section-head").flatMap((head) =>
		head.nextElementSibling ? [gap(head, head.nextElementSibling)] : [],
	);
	const table = all("table.comparison").map((currentTable) => ({
		stacked: style(currentTable.tHead).position === "absolute",
		cells: [...currentTable.querySelectorAll("th, td")].map((cell) => [
			style(cell).textAlign,
			calculateTokenPixels(cell, "paddingTop"),
			calculateTokenPixels(cell, "paddingLeft"),
		]),
	}));
	const facts = find(".facts");
	const foot = find(".foot-in");
	const scene = find(".foot-scene");
	const page = document.documentElement;
	return {
		width: innerWidth,
		scrollWidth: page.scrollWidth,
		sideRows,
		tiles,
		kinds,
		tabs,
		webSearches,
		rows,
		title: title && { paint: paint(title), contrast: contrast(paint(title)) },
		group: group && {
			paint: paint(group),
			radius: calculateTokenPixels(group, "borderTopLeftRadius"),
			height: box(group).height,
			contrast: contrast(paint(group)),
		},
		panelGaps,
		betweenPanels,
		subGaps,
		table,
		facts: facts && {
			edge: calculateTokenPixels(facts, "borderTopWidth"),
			tracks: style(find(".figures")).gridTemplateColumns.split(" ").length,
			size: [".facts h3", ".facts .pair-name", ".figure-value"].map(
				(selector) => calculateTokenPixels(find(selector), "fontSize"),
			),
		},
		foot: foot && [
			calculateTokenPixels(scene, "paddingTop"),
			calculateTokenPixels(foot, "paddingTop"),
			calculateTokenPixels(foot, "rowGap"),
		],
	};
};

export const soupSheetCases = ({ visit, page }) => {
	const measure = async (address = CARD) => {
		await visit(address);
		return page.read(measureSoupSheet, SUBPIXEL);
	};
	return [
		...buildSoupSheetPlateAndSourceCases({
			measure,
			area: AREA,
			groupPlates: GROUP_PLATES,
			minContrast: MIN_CONTRAST,
			paper: PAPER,
			ink: INK,
			kindPlates: KIND_PLATES,
			controlSize: CONTROL_SIZE,
			kindLight: KIND_LIGHT,
			card: CARD,
			subpixel: SUBPIXEL,
			visit,
			page,
			longSourceCards: LONG_SOURCE_CARDS,
			sourceTolerance: SOURCE_TOLERANCE,
			type: TYPE,
		}),
		...buildSoupSheetSpacingAndControlCases({
			areaTitles: AREA_TITLES,
			visit,
			page,
			phoneWidth: PHONE_WIDTH,
			phoneAreaType: PHONE_AREA_TYPE,
			card: CARD,
			loadBalancing: LOAD_BALANCING,
			workspaces: WORKSPACES,
			controlSize: CONTROL_SIZE,
			ink: INK,
			measure,
			tablePadding: TABLE_PADDING,
			type: TYPE,
			headingGaps: HEADING_GAPS,
			subpixel: SUBPIXEL,
			footGaps: FOOT_GAPS,
			kindCount: KIND_COUNT,
		}),
	];
};
