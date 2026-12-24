// Table layouts follow the family boundaries: at tablet width the table spreads out from its stacked phone layout; at desktop width the seats are placed.
// Below the 360 px phone frame the suit dialog needs a compact form.
export default [
	{
		name: "phone",
		below: "--condition-tablet",
		dialogs: { narrowBelow: 360, name: "narrow" },
	},
	{ name: "tablet", below: "--condition-desktop" },
	// Smaller desktops use narrower title, tools and plates until the full furniture fits.
	{ name: "small-desktop", below: 1200 },
	{ name: "desktop" },
];
