// Figures share a stump and have their own head and star positions.
// The head's anchor and star clearance match this animal's drawing.
const raccoonFigure = {
	atSvgUnits: [34, 52],
	body: "podium-raccoon-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 60,
};
// The head's anchor and star clearance match this animal's drawing.
const badgerFigure = {
	atSvgUnits: [34, 52],
	body: "podium-badger-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 70,
};
// The head's anchor and star clearance match this animal's drawing.
const bearFigure = {
	atSvgUnits: [34, 52],
	body: "podium-bear-body",
	arms: "podium-bear-arms",
	up: "podium-bear-arms-up",
	topSvgUnits: 62,
};
// The head's anchor and star clearance match this animal's drawing.
const foxFigure = {
	atSvgUnits: [34, 52],
	body: "podium-fox-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 55,
};
// The head's anchor and star clearance match this animal's drawing.
const frogFigure = {
	atSvgUnits: [34, 52],
	body: "podium-frog-body",
	arms: "podium-frog-arms",
	up: "podium-frog-arms-up",
	topSvgUnits: 72,
};
// The head's anchor and star clearance match this animal's drawing.
const hareFigure = {
	atSvgUnits: [34, 52],
	body: "podium-hare-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 54,
};
// The head's anchor and star clearance match this animal's drawing.
const owlFigure = {
	atSvgUnits: [34, 52],
	body: "podium-owl-body",
	arms: "podium-owl-arms",
	up: "podium-owl-arms-up",
	topSvgUnits: 58,
};
// The head's anchor and star clearance match this animal's drawing.
const hedgehogFigure = {
	atSvgUnits: [32, 108],
	body: "",
	arms: "podium-hedgehog-arms",
	up: "podium-hedgehog-arms-up",
	topSvgUnits: 113,
};
// The head's anchor and star clearance match this animal's drawing.
const heronFigure = {
	atSvgUnits: [26, 52],
	body: "",
	arms: "podium-heron-arms",
	up: "podium-heron-arms-up",
	topSvgUnits: 72,
};
// The head's anchor and star clearance match this animal's drawing.
const snailFigure = {
	atSvgUnits: [34, 122],
	body: "",
	arms: "podium-snail-arms",
	up: "podium-snail-arms-up",
	topSvgUnits: 138,
};
// Each animal resolves to its own head, body and arm placements.
const podiumFigures = {
	raccoon: raccoonFigure,
	badger: badgerFigure,
	bear: bearFigure,
	fox: foxFigure,
	frog: frogFigure,
	hare: hareFigure,
	owl: owlFigure,
	hedgehog: hedgehogFigure,
	heron: heronFigure,
	snail: snailFigure,
};
// The podium's place determines the height of its stump.
const stumpHeightsSvgUnits = [120, 84, 60, 40];
// The base drawing positions the top of the stump at this coordinate.
const STUMP_TOP_SVG_UNITS = 188;
// The figure's view box uses this width.
const STUMP_WIDTH_SVG_UNITS = 140;
// The shadow extends the figure's view box by this amount.
const STUMP_SHADOW_SVG_UNITS = 6;
// The stump is inset from the figure's left edge.
const STUMP_X_SVG_UNITS = 14;
// The stump face spans this width.
const STUMP_FACE_SVG_UNITS = 112;
// The stump and the winner's star share this centre coordinate.
const STUMP_CENTRE_SVG_UNITS = 70;
// The ellipse uses this horizontal radius.
const STUMP_RADIUS_SVG_UNITS = 56;
// The outer growth ring uses this radius.
const RING_OUT_SVG_UNITS = 40;
// The inner growth ring uses this radius.
const RING_IN_SVG_UNITS = 22;
// The star is placed above the animal's top.
const STAR_OFFSET_SVG_UNITS = 16;
// The winner's fireflies occupy these slots around the figure.
const firefliesSvgUnits = {
	y1: 130,
	x2: 122,
	y2: 116,
	y3: 88,
	x4: 128,
	y4: 76,
};

export {
	podiumFigures,
	stumpHeightsSvgUnits,
	STUMP_TOP_SVG_UNITS,
	STUMP_WIDTH_SVG_UNITS,
	STUMP_SHADOW_SVG_UNITS,
	STUMP_X_SVG_UNITS,
	STUMP_FACE_SVG_UNITS,
	STUMP_CENTRE_SVG_UNITS,
	STUMP_RADIUS_SVG_UNITS,
	RING_OUT_SVG_UNITS,
	RING_IN_SVG_UNITS,
	STAR_OFFSET_SVG_UNITS,
	firefliesSvgUnits,
};
