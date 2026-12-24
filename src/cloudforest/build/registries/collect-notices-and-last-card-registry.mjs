export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=signal30",
			shows: "Collect question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=paused",
			shows: "Collect paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=away",
			shows: "Collect hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=back",
			shows: "Collect visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=slept",
			shows: "Collect awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready",
			shows:
				"Six cards per hand, each seat’s list of four services, the mover’s cards ready to play",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=question",
			shows: "A question from a card the mover plays from its hand",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=right",
			shows: "The right answer, before the card goes to the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=wrong",
			shows: "The question window shows the answer and the missed verdict",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=shown&answers=aloud",
			shows:
				"The correct answer appears beneath the question with the judging buttons at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=collect",
			shows: "Collect standings by entries filled and right answers",
		},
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
		{
			page: "cloudforest/index.html",
			state: "?state=choose&turn=2",
			shows: "Last card’s second seat acts, with its plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&ceremony=1",
			shows: "the end of Last card once its ceremony has played",
			plays:
				"seats settle from last place to first; first place cheers while both actions stay in sight",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&critter=hedgehog",
			shows: "Last card's table with the hedgehog round the stump",
			plays: "the hedgehog curls into a ball once and uncurls",
			wait: 1200,
		},
	],
};
