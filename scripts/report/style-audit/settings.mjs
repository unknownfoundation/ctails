// Style inventory keeps each reported value's spellings within the table width.
export const MAX_SPELLINGS = 4;
export const PRODUCT_NAMES = Object.freeze({
	cloudsoup: "Cloud Soup",
	cloudballoon: "Cloud Balloon",
	cloudforest: "Cloud Forest",
	cloudsunset: "Cloud Sunset",
});

export const AUDIT_POLICY = Object.freeze({
	near: 0.5,
	curveNear: 0.005,
	hairline: 1, // A nudge does not justify another scale step.
	typeFloor: 16,
	worldFloor: "--duration-4",
	loop: 2000, // A long unnamed duration can be a resting loop rather than an action.
	bigRadius: 100,
	roundRadius: 400,

	symmetry: 0.12, // a curve this near its mirror, starting flat, moves from place to place
	flatStart: 0.2,
	step: Object.freeze({
		type: /^--type-\d$/,
		space: /^--space-\d$/,
		radius: /^--radius-\d$/,
		duration: /^--duration-\d$/,
	}),
});
