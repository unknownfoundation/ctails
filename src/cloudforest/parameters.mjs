export default [
	{
		name: "at",
		pages: ["cloudforest/index.html"],
		values: "The millisecond at which a shuffle review opens paused",
		appliesTo: "The registered page",
		readers: ["src/cloudforest/features/table/managers/table-opening.mjs"],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "answers",
		pages: ["cloudforest/index.html"],
		values:
			"pick or aloud: Choose or Say in setup. Existing Flash review addresses without this parameter keep their spoken questions.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/flash-review.mjs",
			"src/cloudforest/build/review-states/review-position.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/flash-review.mjs",
		],
	},
	{
		name: "areas",
		pages: ["cloudforest/index.html"],
		values:
			"area ids, comma between (storage,databases): the areas in play on the second setup step; all of them when left out",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "card",
		pages: ["cloudforest/index.html"],
		values:
			'with state=late, the card whose question runs out of time: ace or queen (the "when" question without it)',
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "ceremony",
		pages: ["cloudforest/index.html"],
		values:
			"1: with screen=end, the end's ceremony plays once, as a game ended by play does",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/table/managers/table-painting.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "critter",
		pages: ["cloudforest/index.html"],
		values:
			"hedgehog, owl or mushroom: that creature does its one thing once, as a press makes it",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "dialog",
		pages: ["cloudforest/index.html"],
		values: 'about opens "About this page" over the way in',
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "end",
		pages: ["cloudforest/index.html"],
		values:
			"early or decks for Last card, Ladder and Collect; board-empty for Flash. The value selects how the reviewed game finished.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/flash-review.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/end-reviews.mjs",
		],
	},
	{
		name: "outcome",
		pages: ["cloudforest/index.html"],
		values:
			"one-seat, one, shared-first-2, shared-first-3, shared-second or all-tied, subject to the selected seat count.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/flash-review.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/end-reviews.mjs",
		],
	},
	{
		name: "face",
		pages: ["cloudforest/index.html"],
		values: "long, clue, ask, back or explanation for a question",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "services",
		pages: ["cloudforest/index.html"],
		values: "3, 4 or 5 services to collect on setup and review tables",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/build/review-states/review-position.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "height",
		pages: ["cloudforest/index.html"],
		values: "5, 10 or 15 rungs, subject to the available Ladder offer",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/build/review-states/review-position.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "game",
		pages: ["cloudforest/index.html"],
		values:
			"last-card, ladder, collect or flash selects the game. Review addresses can open their tables",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/board-review-parts.mjs",
			"src/cloudforest/build/render-pages.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/end-reviews.mjs",
			"src/cloudforest/board-page.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "notice",
		pages: ["cloudforest/index.html"],
		values:
			"1 shows the lost-game notice as a fresh game starts. unavailable shows the storage notice. tabs shows the other-tab notice.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "screen",
		pages: ["cloudforest/index.html"],
		values: 'setup or end: "Choose a game" or the end of a game',
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/build/templates/early-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/board-review-parts.mjs",
			"src/cloudforest/build/review-states/flash-review.mjs",
			"src/cloudforest/build/review-states/collect-review.mjs",
			"src/cloudforest/build/review-states/ladder-review.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/end-reviews.mjs",
			"src/cloudforest/features/table/managers/pause.mjs",
		],
	},
	{
		name: "seats",
		pages: ["cloudforest/index.html"],
		values:
			"1, 2, 3 or 4: the seats at the table, or the podium of that many at the end",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/board-page.mjs",
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/review-position.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/build/review-states/end-reviews.mjs",
		],
	},
	{
		name: "seed",
		pages: ["cloudforest/index.html"],
		values:
			"An unsigned 32-bit decimal number fixes the opening deal of a game for its review",
		appliesTo: "The registered page",
		readers: ["src/cloudforest/features/table/managers/table-opening.mjs"],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "sound",
		pages: ["cloudforest/index.html"],
		values: "off: the bar's sound switch off",
		appliesTo: "All site pages with the family sound switch",
		readers: [
			"src/shared/sound/sound-preference.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/features/table/managers/table-opening.mjs",
		],
	},
	{
		name: "state",
		pages: ["cloudforest/index.html"],
		values:
			"The state values in the registered examples below select game positions or the way in. The legacy abandon address is read as paused.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/features/table/managers/table-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/board-review-parts.mjs",
			"src/cloudforest/build/review-states/flash-review.mjs",
			"src/cloudforest/build/review-states/cycle-review.mjs",
			"src/cloudforest/build/review-states/collect-review.mjs",
			"src/cloudforest/build/review-states/ladder-review.mjs",
		],
		writers: [
			"src/cloudforest/page-registry.mjs#states",
			"src/cloudforest/board-page.mjs",
		],
	},
	{
		name: "step",
		pages: ["cloudforest/index.html"],
		values: "1 opens Choose a game, 2 opens Your table and 3 opens The game.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/features/setup/managers/areas.mjs",
			"src/cloudforest/features/setup/managers/address-opening.mjs",
			"src/cloudforest/build/templates/early-opening.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
			"src/cloudforest/build/review-states/board-review-parts.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
	{
		name: "turn",
		pages: ["cloudforest/index.html"],
		values: "1 to 4: the seat whose turn it is",
		appliesTo: "The registered page",
		readers: [
			"src/cloudforest/adapters/address.mjs",
			"src/cloudforest/build/review-states/table-reviews.mjs",
		],
		writers: ["src/cloudforest/page-registry.mjs#states"],
	},
];
