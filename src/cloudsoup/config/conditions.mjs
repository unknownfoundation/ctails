export default [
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
	{
		name: "q-narrow",
		predicate: "(max-width: 63.99em)",
		description:
			"a phone or a tablet: the side column is a drawer (app.js reads it; a stylesheet writes @media (--q-narrow))",
	},
	{
		name: "q-wide",
		predicate: "(min-width: 64em)",
		description:
			"a desktop: the side column stands beside the cards, 1024px and over (@media (--q-wide))",
	},
];
