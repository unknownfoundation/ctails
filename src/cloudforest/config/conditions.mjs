// The setup and page styles use these named viewport conditions.
export default [
	{
		name: "q-setup-shallow",
		predicate: "(max-height: 29.99rem)",
		description:
			"Reclaims vertical space for the setup steps in a shallow viewport.",
	},
	{
		name: "q-setup-height",
		predicate: "(max-height: 50rem)",
		description:
			"Keeps the Areas heading with its first row on Ladder's longer setup page.",
	},
	{
		name: "q-setup-short",
		predicate: "(max-height: 46.25rem)",
		description:
			"Makes room for a compact Ladder heading above the Areas controls.",
	},
	{
		name: "q-page-short",
		predicate: "(max-height: 47.99rem)",
		description:
			"Reduces the Forest page's vertical spacing on a short screen.",
	},
];
