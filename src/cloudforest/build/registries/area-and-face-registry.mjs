export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=2&areas=storage",
			shows: "Storage Last card with two seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&seats=3",
			shows: "Full-deck Collect with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=4",
			shows: "The full deck at four seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&seats=4&areas=identity",
			shows: "Collect starts with four seats in one area",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&seats=2",
			shows: "The Transit Gateway question window over the two-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=long",
			shows: "Three long sentence choices stacked in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=clue",
			shows: "The longest clue in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=ask",
			shows: "The gp2 question window with figure choices in one column",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong&face=back",
			shows:
				"A long explanation and its source links in the question window, with Next turn at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong&face=explanation",
			shows:
				"The longest explanation in the deck and its source links, with Next turn at the foot",
		},
	],
};
