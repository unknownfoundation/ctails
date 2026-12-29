export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "",
			shows:
				'"Choose a game": Last card, Ladder, Collect, Flash cards. A plain visit with a compatible saved table opens that table paused',
			plays:
				"the page's firs grow out of the ground, the farther first; the masthead's star turns once",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=home&sound=off",
			shows: '"Choose a game" with the bar\'s sound switch off',
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=home&dialog=about",
			group: "main-page",
			choice: "about",
			shows: "The About this page dialog sits over the game list.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=players&game=last-card",
			shows:
				'"Set the table" for Last card on its first page, "Your table": two seats and the players',
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=players&game=last-card&seats=4",
			group: "table-setup",
			choice: "players",
			shows: "Four places show the players’ names and portraits.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=home",
			group: "main-page",
			choice: "overview",
			shows: "The four games stand among the trees.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card",
			group: "table-setup",
			choice: "game-settings",
			shows: "The settings show the areas, decks and time for Last card.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&seed=42",
			shows: "Last card setup with a repeatable opening deal",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect",
			group: "table-setup",
			choice: "services-to-collect",
			shows: "The settings show how many services each player collects.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect&services=3",
			shows: "Collect setup with three services selected",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&areas=none",
			group: "table-setup",
			choice: "no-area-chosen",
			shows: "The areas are clear and Start the game is unavailable.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect&areas=cost",
			shows: "Cost cannot deal any Collect list",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect&areas=containers&services=5",
			shows:
				"Collect keeps five services selected and Start waits when Containers cannot deal five",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&seats=3",
			shows: "Last card with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&areas=storage",
			shows: "The cards with Storage alone in play",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&areas=storage,databases",
			shows: '"The game" with Storage and Databases in play',
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=setup&step=game&game=last-card&areas=business-applications",
			shows: '"The game" with Business applications alone in play',
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&seats=4&areas=cost",
			shows:
				'"The game" with the Cost pool for four seats and every height available',
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&seats=2&areas=storage",
			shows: "Storage Last card with two seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect&seats=3",
			shows: "Full-deck Collect with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=last-card&seats=4",
			shows: "The full deck at four seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=collect&seats=4&areas=identity",
			shows: "Collect starts with four seats in one area",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=flash&seats=4",
			shows: "The fixed-board Flash setup for four seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=flash",
			shows: '"The game" for Flash cards: Choose or Say under Answers',
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=setup&step=game&game=ladder&seats=3&areas=developer-tools",
			shows: "Three-seat Ladder in Developer Tools with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=ladder&seats=1&areas=generative-ai",
			shows: "Solo Ladder in Generative AI with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=ladder&seats=4&areas=storage",
			shows: "Four-seat Ladder in Storage with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=ladder&seats=3&areas=containers",
			shows: "Three-seat Ladder in Containers with its rung choices",
			design: "?screen=setup&step=game&game=ladder&seats=3&areas=networking",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=setup&step=game&game=ladder&seats=4",
			shows: "Four-seat Ladder across all areas with the full rung menu",
		},
	],
};
