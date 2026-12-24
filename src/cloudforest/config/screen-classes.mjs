// The ascending viewport limits choose the table arrangement; the suit dialog has its own narrower bound.
export default [
	{ name: "phone", below: 768, dialogs: { narrowBelow: 360 } },
	{ name: "tablet", below: 1000 },
	{ name: "small-desktop", below: 1200 },
	{ name: "desktop" },
];
