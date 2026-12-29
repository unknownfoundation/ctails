// The same choice in a group has the same place in every site's list, even when its records arrive in a different order.
export const SECTION_LABELS = {
	pages: "Pages",
	animations: "Animations",
	sounds: "Sounds",
	colours: "Colours",
};

export const PAGE_LABELS = {
	"main-page": {
		title: "Main page",
		choices: {
			overview: "Overview",
			"areas-menu": "Areas menu",
			about: "About this page",
			"answers-lost": "Saved answers lost",
			"storage-unavailable": "Cannot save progress",
			"other-tab": "Game open in another tab",
		},
	},
	search: {
		title: "Search",
		choices: {
			"empty-search": "Empty search",
			matches: "Matches",
			"retired-service": "Retired service",
			"nothing-found": "Nothing found",
			waiting: "Loading",
			failed: "Failed to load",
		},
	},
	cards: {
		title: "Cards",
		choices: {
			"full-card": "Full card",
			"brief-card": "Brief card",
		},
	},
	rules: {
		title: "Rules",
		choices: {
			"last-card": "Last card",
		},
	},
	entries: {
		title: "Entries",
		choices: {
			"end-date-set": "End date set",
			"version-deadlines": "Version deadlines",
			renamed: "Renamed",
			ended: "Ended",
			"no-new-customers": "No new customers",
			"another-day": "Another day",
		},
	},
	"quiz-setup": {
		title: "Quiz setup",
		choices: {
			"ready-to-start": "Ready to start",
			waiting: "Loading",
			failed: "Failed to load",
		},
	},
	question: {
		title: "Question",
		choices: {
			"one-answer": "One answer",
			"two-answers": "Two answers",
			"ten-seconds-left": "Ten seconds left",
			paused: "Paused",
			leaving: "Leaving",
			"one-of-two": "One of two answers picked",
		},
	},
	answer: {
		title: "Answer",
		choices: {
			right: "Right",
			wrong: "Wrong",
			"time-up": "Time is up",
		},
	},
	report: {
		title: "Report",
		choices: {
			"some-missed": "Some missed",
			"nothing-missed": "Nothing missed",
		},
	},
	"table-setup": {
		title: "Table setup",
		choices: {
			players: "Players",
			"game-settings": "Game settings",
			"services-to-collect": "Services to collect",
			"no-area-chosen": "No area chosen",
		},
	},
	table: {
		title: "Table",
		choices: {
			"game-lost": "Saved game lost",
			paused: "Paused",
			"two-players": "Two players",
			"three-players": "Three players",
			"four-players": "Four players",
			"tab-returned": "Back after being away",
			"tab-hidden": "Away in another tab",
		},
	},
	"last-card": {
		title: "Last card",
		choices: {
			question: "Question",
			"long-answers": "Long answers",
			"answer-picked": "Answer picked",
			"answer-aloud": "Answer shown",
			"ten-seconds-left": "Ten seconds left",
			right: "Right",
			wrong: "Wrong",
			"time-up": "Time is up",
			"draw-a-card": "Draw a card",
			"king-debt": "King answered",
			"suit-choice": "Name a suit",
			"jack-answered": "Jack answered",
			"ace-answered": "Ace answered",
			"card-removal": "Remove a card",
			"last-deck": "Last deck",
		},
	},
	ladder: {
		title: "Ladder",
		choices: {
			"your-turn": "Your turn",
			question: "Question",
			"one-rung-up": "One rung up",
			"same-rung": "Same rung",
			"one-rung-down": "One rung down",
			"fifteen-rungs": "Fifteen rungs",
		},
	},
	collect: {
		title: "Collect",
		choices: {
			"your-turn": "Your turn",
			"five-services": "Five services",
			question: "Question",
			right: "Right",
			"draw-a-card": "Draw a card",
		},
	},
	"flash-cards": {
		title: "Flash cards",
		choices: {
			"your-turn": "Pick a card",
			"second-board": "Second board",
			question: "Question",
			"answer-shown": "Answer shown",
			"time-up": "Time is up",
		},
	},
	"end-of-a-game": {
		title: "End of a game",
		choices: {
			"four-players": "Four players",
			"one-player": "One player",
			"shared-first": "Two share first",
		},
	},
};

export const ANIMATION_LABELS = {
	"main-page": {
		title: "Main page",
		choices: {
			"page-opens": "Page opens",
			"logo-pressed": "Logo pressed",
			"group-in-view": "Group in view",
			"sun-pressed": "Sun pressed",
			"aerostat-pressed": "Aerostat pressed",
			"notice-appears": "Notice appears",
			"notice-closes": "Notice closes",
			"month-changes": "Month changes",
			"heron-pecks": "Heron pecks",
			"heron-pressed": "Heron pressed",
		},
	},
	search: {
		title: "Search",
		choices: {
			"matches-appear": "Matches appear",
		},
	},
	cards: {
		title: "Cards",
		choices: {
			"card-opens": "Card opens",
		},
	},
	entries: {
		title: "Entries",
		choices: {
			"entry-opens": "Entry opens",
		},
	},
	"group-drawings": {
		title: "Group drawings",
		choices: {
			"end-date-set": "End date set",
			"no-new-customers": "No new customers",
			ended: "Ended",
			renamed: "Renamed",
			"version-deadlines": "Version deadlines",
		},
	},
	question: {
		title: "Question",
		choices: {
			"next-question": "Next question",
		},
	},
	answer: {
		title: "Answer",
		choices: {
			right: "Right",
			wrong: "Wrong",
		},
	},
	report: {
		title: "Report",
		choices: {
			"report-opens": "Report opens",
			"nothing-missed": "Nothing missed",
		},
	},
	"table-setup": {
		title: "Table setup",
		choices: {
			"next-step": "Next step",
			"previous-step": "Previous step",
		},
	},
	table: {
		title: "Table",
		choices: {
			"table-opens": "Table opens",
			"cards-dealt": "Cards dealt",
			"card-played": "Card played",
			"card-drawn": "Card drawn",
			"deck-shuffled": "Deck shuffled",
			"turn-passes": "Turn passes",
			"owl-pressed": "Owl pressed",
			"hedgehog-pressed": "Hedgehog pressed",
			"mushroom-pressed": "Mushroom pressed",
		},
	},
	"last-card": {
		title: "Last card",
		choices: {
			right: "Right",
			wrong: "Wrong",
			"card-removed": "Card removed",
		},
	},
	ladder: {
		title: "Ladder",
		choices: {
			"one-rung-up": "One rung up",
			"one-rung-down": "One rung down",
		},
	},
	"flash-cards": {
		title: "Flash cards",
		choices: {
			"card-turns-over": "Card turns over",
		},
	},
	"end-of-a-game": {
		title: "End of a game",
		choices: {
			"awards-given": "Awards given",
		},
	},
};

export const SOUND_LABELS = {
	choose: "Choice made",
	soft: "Button pressed",
	right: "Right",
	climb: "One step up",
	wrong: "Wrong",
	late: "Time is up",
	summit: "Nothing missed",
	puff: "Aerostat pressed",
	knock: "Press on the table",
	turn: "Card opens",
	sig30: "Thirty seconds left",
	deal: "Cards dealt",
	pick: "Name, portrait or card picked",
	change: "Choice changed",
	confirm: "Answer confirmed",
	pass: "Turn passes",
	pause: "Paused",
	resume: "Played on",
	sheet: "Page turned",
	suit: "Suit named",
	riffle: "Deck shuffled",
	flip: "Card turns over",
	count: "Second counted",
	critter: "Animal moves",
	win: "Winner named",
};

export const SOUND_GROUPS = {
	setup: "Setting up the table",
	cards: "Playing cards",
	answers: "Answering a question",
	turns: "Taking turns",
	breaks: "Pauses and page turns",
	ending: "End of a game",
};

export const COLOUR_LABELS = {
	"--ground": "Surfaces",
	"--ink": "Text and lines",
	"--object-1": "Illustrations",
	"--action": "Buttons",
	"--right": "Answers",
	"--shadow": "Shadows and progress",
	"--sign-what": "Signs",
	"--verdict-right": "Answer marks",
	"--status-sun": "Status marks",
	"--letter-tile-fill": "Letter tiles",
	"--paper": "Paper",
	"--color-sky-high": "Sky and balloon",
	"--night": "Forest at night",
	"--gold": "Gold",
	"--wood": "Table and stumps",
	"--what": "Card suits",
	"--firefly-on": "Fireflies and lantern",
	"--owl": "Animals",
	"--dusk": "Dusk",
	"--row": "Entries",
	"--near": "Service groups",
};
