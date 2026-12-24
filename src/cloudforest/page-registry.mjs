export default {
	areaRegistries: [
		"build/registries/opening-setup-registry.mjs",
		"build/registries/last-card-registry.mjs",
		"build/registries/collect-notices-and-last-card-registry.mjs",
		"build/registries/area-and-face-registry.mjs",
		"build/registries/rules-registry.mjs",
		"build/registries/scheduled-games-registry.mjs",
		"build/registries/scheduled-tables-registry.mjs",
	],
	parameterRegistry: "parameters.mjs",
	pages: {
		"cloudforest/index.html": {
			name: "The game",
			is: 'The game\'s page: the way in ("Choose a game" and "Set the table"), the table of play for each of the four games, and the end of a game.',
		},
		"cloudforest/rules-last-card.html": {
			name: "Last card rules",
			is: "Last card's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
		"cloudforest/rules-ladder.html": {
			name: "Ladder rules",
			is: "Ladder's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
		"cloudforest/rules-collect.html": {
			name: "Collect rules",
			is: "Collect's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
			hash: "services-3 or services-5 chooses the rules for that list size. The page opens at four services by default.",
		},
		"cloudforest/rules-flash.html": {
			name: "Flash cards rules",
			is: "Flash cards' rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
	},
	states: [
		{
			page: "cloudforest/index.html",
			state:
				"?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2",
			shows: "Two Collect players share first after the decks run out",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=must-take",
			shows: "A seat owes a press on the deck",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=king-take",
			shows: "The next seat takes the king’s cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=shuffle&at=500",
			shows: "The gather held half a second into the shuffle",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=must-take",
			shows: "The empty Ladder hand needs one card from the deck",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=must-take",
			shows: "After a right answer the card is gone and the deck owes its top",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
	],
};
