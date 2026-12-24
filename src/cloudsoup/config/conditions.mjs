// The overview grid selects its named layout conditions at the listed viewport widths.
export default [
	{
		name: "q-overview-compact",
		predicate: "(width < 30rem)",
		description: "Width where the reference overview uses its compact grid.",
	},
	{
		name: "q-overview-pair",
		predicate: "(48rem <= width < 80rem)",
		description: "the viewport range where group squares fit two columns",
	},
	{
		name: "q-overview-triple",
		predicate: "(width >= 80rem)",
		description: "the viewport range where group squares fit three columns",
	},
];
