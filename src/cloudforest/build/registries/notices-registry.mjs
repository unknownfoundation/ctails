export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?notice=1",
			choice: "saved-game-lost",
			shows:
				"A message says the saved game is lost. A new game starts at the table.",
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
