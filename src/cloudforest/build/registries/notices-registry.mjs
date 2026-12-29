export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=last-card&state=your-turn&notice=progress-lost",
			group: "table",
			choice: "game-lost",
			shows:
				"The saved game is lost. A new deal is on the table behind the notice.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=home&notice=storage-unavailable",
			group: "main-page",
			choice: "storage-unavailable",
			shows: "A notice on Choose a game says the game cannot be saved.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=home&notice=other-tab",
			group: "main-page",
			choice: "other-tab",
			shows: "The notice says the game is open in another tab.",
		},
	],
};
