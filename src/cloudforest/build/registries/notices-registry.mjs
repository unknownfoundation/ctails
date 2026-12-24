export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?notice=1",
			shows: "A new game at the table with the lost-game notice",
		},
		{
			page: "cloudforest/index.html",
			state: "?notice=unavailable",
			shows:
				'"Choose a game" with the information notice about unavailable game storage',
		},
		{
			page: "cloudforest/index.html",
			state: "?notice=tabs",
			shows:
				'"Choose a game" with the information notice about play in another tab',
		},
	],
};
