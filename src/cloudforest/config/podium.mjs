// Figures share a stump; each head's anchor and star clearance match its animal drawing.
const raccoonFigure = {
	atSvgUnits: [34, 52],
	body: "podium-raccoon-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 60,
};

const badgerFigure = {
	atSvgUnits: [34, 52],
	body: "podium-badger-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 70,
};

const bearFigure = {
	atSvgUnits: [34, 52],
	body: "podium-bear-body",
	arms: "podium-bear-arms",
	up: "podium-bear-arms-up",
	topSvgUnits: 62,
};

const foxFigure = {
	atSvgUnits: [34, 52],
	body: "podium-fox-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 55,
};

const frogFigure = {
	atSvgUnits: [34, 52],
	body: "podium-frog-body",
	arms: "podium-frog-arms",
	up: "podium-frog-arms-up",
	topSvgUnits: 72,
};

const hareFigure = {
	atSvgUnits: [34, 52],
	body: "podium-hare-body",
	arms: "podium-arms",
	up: "podium-arms-up",
	topSvgUnits: 54,
};

const owlFigure = {
	atSvgUnits: [34, 52],
	body: "podium-owl-body",
	arms: "podium-owl-arms",
	up: "podium-owl-arms-up",
	topSvgUnits: 58,
};

const hedgehogFigure = {
	atSvgUnits: [32, 108],
	body: "",
	arms: "podium-hedgehog-arms",
	up: "podium-hedgehog-arms-up",
	topSvgUnits: 113,
};

const heronFigure = {
	atSvgUnits: [26, 52],
	body: "",
	arms: "podium-heron-arms",
	up: "podium-heron-arms-up",
	topSvgUnits: 72,
};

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

// Stumps step down 120, 84, 60, 40 from first to fourth, so the order reads from the silhouette.
const stumpHeightsSvgUnits = [120, 84, 60, 40];

// The base drawing positions the top of the stump at this coordinate.
const STUMP_TOP_SVG_UNITS = 188;

// The figure's view box uses this width.
const STUMP_WIDTH_SVG_UNITS = 140;

// The stump casts a 6-unit shadow so it stands on the ground rather than floating.
const STUMP_SHADOW_SVG_UNITS = 6;

// The stump face spans four fifths (112) of the 140-unit figure box, leaving 14 units each side for the outline and shadow.
const STUMP_FACE_SVG_UNITS = 112;

const STUMP_X_SVG_UNITS = (STUMP_WIDTH_SVG_UNITS - STUMP_FACE_SVG_UNITS) / 2;

// The stump and the winner's star share this centre coordinate.
const STUMP_CENTRE_SVG_UNITS = STUMP_WIDTH_SVG_UNITS / 2;

// The ellipse uses this horizontal radius.
const STUMP_RADIUS_SVG_UNITS = STUMP_FACE_SVG_UNITS / 2;

// Growth rings at 40 and 22 of the 56-unit top radius, two rings spaced to read as a cut stump.
const RING_OUT_SVG_UNITS = 40;

// The inner growth ring uses this radius.
const RING_IN_SVG_UNITS = 22;

// The winner's star floats 16 units above the head, clear of ears and crests.
const STAR_OFFSET_SVG_UNITS = 16;

// The winner's fireflies occupy these slots around the figure.
const firefliesSvgUnits = {
	// The fireflies sit beside and below the head (y 76–130, x 122–128), so they never cover the winner's face.
	y1: 130,
	x2: 122,
	y2: 116,
	y3: 88,
	x4: 128,
	y4: 76,
};

export {
	firefliesSvgUnits,
	podiumFigures,
	RING_IN_SVG_UNITS,
	RING_OUT_SVG_UNITS,
	STAR_OFFSET_SVG_UNITS,
	STUMP_CENTRE_SVG_UNITS,
	STUMP_FACE_SVG_UNITS,
	STUMP_RADIUS_SVG_UNITS,
	STUMP_SHADOW_SVG_UNITS,
	STUMP_TOP_SVG_UNITS,
	STUMP_WIDTH_SVG_UNITS,
	STUMP_X_SVG_UNITS,
	stumpHeightsSvgUnits,
};
