// Figures share a stump and have their own head and star positions.
const FIG_RACCOON = {
	at: [34, 52],
	body: "w-raccoon-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 60,
};
const FIG_BADGER = {
	at: [34, 52],
	body: "w-badger-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 70,
};
const FIG_BEAR = {
	at: [34, 52],
	body: "w-bear-body",
	arms: "w-bear-arms",
	up: "w-bear-arms-up",
	top: 62,
};
const FIG_FOX = {
	at: [34, 52],
	body: "w-fox-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 55,
};
const FIG_FROG = {
	at: [34, 52],
	body: "w-frog-body",
	arms: "w-frog-arms",
	up: "w-frog-arms-up",
	top: 72,
};
const FIG_HARE = {
	at: [34, 52],
	body: "w-hare-body",
	arms: "w-arms",
	up: "w-arms-up",
	top: 54,
};
const FIG_OWL = {
	at: [34, 52],
	body: "w-owl-body",
	arms: "w-owl-arms",
	up: "w-owl-arms-up",
	top: 58,
};
const FIG_HEDGEHOG = {
	at: [32, 108],
	body: "",
	arms: "w-hedgehog-arms",
	up: "w-hedgehog-arms-up",
	top: 113,
};
const FIG_HERON = {
	at: [26, 52],
	body: "",
	arms: "w-heron-arms",
	up: "w-heron-arms-up",
	top: 72,
};
const FIG_SNAIL = {
	at: [34, 122],
	body: "",
	arms: "w-snail-arms",
	up: "w-snail-arms-up",
	top: 138,
};
const PODIUM_FIGURES = {
	raccoon: FIG_RACCOON,
	badger: FIG_BADGER,
	bear: FIG_BEAR,
	fox: FIG_FOX,
	frog: FIG_FROG,
	hare: FIG_HARE,
	owl: FIG_OWL,
	hedgehog: FIG_HEDGEHOG,
	heron: FIG_HERON,
	snail: FIG_SNAIL,
};
const STUMP_HEIGHTS = [120, 84, 60, 40];
const STUMP_TOP = 188;
const STUMP_WIDTH = 140;
const STUMP_SHADOW = 6;
const STUMP_X = 14;
const STUMP_FACE = 112;
const STUMP_CENTRE = 70;
const STUMP_RADIUS = 56;
const RING_OUT = 40;
const RING_IN = 22;
const STAR_OFFSET = 16;
const FIREFLIES = { y1: 130, x2: 122, y2: 116, y3: 88, x4: 128, y4: 76 };

export {
	PODIUM_FIGURES,
	STUMP_HEIGHTS,
	STUMP_TOP,
	STUMP_WIDTH,
	STUMP_SHADOW,
	STUMP_X,
	STUMP_FACE,
	STUMP_CENTRE,
	STUMP_RADIUS,
	RING_OUT,
	RING_IN,
	STAR_OFFSET,
	FIREFLIES,
};
