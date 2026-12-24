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
			state: "?sound=off",
			shows: '"Choose a game" with the bar\'s sound switch off',
		},
		{
			page: "cloudforest/index.html",
			state: "?dialog=about",
			shows: 'the dialog "About this page" over the way in',
		},
		{
			page: "cloudforest/index.html",
			state: "?game=last-card&state=choose",
			shows: "Last card at the table with a card ready to play",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=2",
			shows:
				'"Set the table" for Last card on its first page, "Your table": two seats and the players',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=2&state=small",
			shows: '"Your table" with four seats',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3",
			shows:
				'"Set the table" on its second page, "The game": the way of answering, answer timer, card captions and areas',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=1",
			shows: '"Choose a game", opened directly by its step',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card",
			shows: "The game setup step for Last card.",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seed=42",
			shows: "Last card setup with a repeatable opening deal",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect",
			shows: '"The game" for Collect',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&services=3",
			shows: "Collect setup with three services selected",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&areas=",
			shows: "Last card needs an area before Start is available",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&areas=cost",
			shows: "Cost cannot deal any Collect list",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&areas=containers&services=5",
			shows:
				"Collect keeps five services selected and Start waits when Containers cannot deal five",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready&services=5",
			shows: "The opening Collect hand and a list of five different services",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-3",
			shows: "Collect's rules with three services",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-5",
			shows: "Collect's rules with five services",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=3",
			shows: "Last card with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=storage",
			shows: "The cards with Storage alone in play",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=storage,databases",
			shows: '"The game" with Storage and Databases in play',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=business-applications",
			shows: '"The game" with Business applications alone in play',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=cost&state=small",
			shows:
				'"The game" with the Cost pool for four seats and every height available',
		},
	],
};
