// The ascending viewport limits reserve space for the table arrangement; narrow phones also need a compact suit dialog.
export default [
	{ name: "phone", below: 768, dialogs: { narrowBelow: 360 } },
	{ name: "tablet", below: 1000 },
	{ name: "small-desktop", below: 1200 },
	{ name: "desktop" },
];
