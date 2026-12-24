// The drawing gives the ellipse that contains the table's hands and cards.
import { listMarkupNodes, parseHtml } from "../../../shared/build/html.mjs";

const whitespacePattern = /\s+/;

const spaceOrCommaPattern = /[\s,]+/;

const STUMP_DRAWING = "assets/drawings/stump.svg";

const VIEW_BOX_VALUES = 4;

const SURFACE_SHARE_DECIMALS = 6;

// The rounded shares keep the table's coordinates stable across the scale of the drawing.
/** @param {number} length @param {number} span */
const calculateSurfaceShare = (length, span) =>
	Number((length / span).toFixed(SURFACE_SHARE_DECIMALS));

/** @typedef {{name?: string, attributes?: Record<string, string>}} DrawingNode */
/** @param {(file: string) => string} readDrawing */
export const readStumpSurface = (readDrawing) => {
	const document = parseHtml(readDrawing(STUMP_DRAWING));
	/** @type {DrawingNode[]} */
	const nodes = [...listMarkupNodes(document)];
	const svg = nodes.find((node) => node.name === "svg");
	const bark = nodes.find(
		(node) =>
			node.name === "ellipse" &&
			node.attributes?.class?.split(whitespacePattern).includes("stump-bark"),
	);
	if (!bark?.attributes)
		throw new Error(`${STUMP_DRAWING}: missing stump-bark ellipse`);
	const ellipse = bark.attributes;

	const bounds = svg?.attributes?.["viewBox".toLowerCase()]
		?.trim()
		.split(spaceOrCommaPattern)
		.map(Number);
	const [left, top, width, height] = bounds ?? [];
	const [x, y, across, down] = ["cx", "cy", "rx", "ry"].map((attribute) =>
		Number(ellipse[attribute]?.trim() || NaN),
	);
	if (
		bounds?.length !== VIEW_BOX_VALUES ||
		![left, top, width, height, x, y, across, down].every(Number.isFinite) ||
		Math.min(width, height, across, down) <= 0
	)
		throw new Error(`${STUMP_DRAWING}: invalid viewBox or stump-bark ellipse`);
	return {
		centreX: calculateSurfaceShare(x - left, width),
		centreY: calculateSurfaceShare(y - top, height),
		radiusX: calculateSurfaceShare(across, width),
		radiusY: calculateSurfaceShare(down, height),
	};
};
