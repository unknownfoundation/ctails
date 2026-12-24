export default {
	areaRegistries: [
		"build/registries/opening-setup-registry.mjs",
		"build/registries/notices-registry.mjs",
		"build/registries/last-card-registry.mjs",
		"build/registries/collect-registry.mjs",
		"build/registries/ladder-registry.mjs",
		"build/registries/flash-registry.mjs",
		"build/registries/rules-registry.mjs",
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
	states: [],
};
