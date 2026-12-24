export default {
	heading: {
		turn: "A turn",
		game: "The game",
		end: "The end",
	},
	table: {
		rules: "Opening Rules holds both clocks. Back returns straight to play.",
		end: "End game on the table asks whether to keep playing, restart or leave. In Pause, End game returns straight to game choice.",
	},
	quantity: {
		card: {
			one: "{count} card",
			many: "{count} cards",
		},
		deck: {
			one: "{count} deck",
			many: "{count} decks",
		},
		rung: {
			one: "{count} rung",
			many: "{count} rungs",
		},
		seat: {
			one: "{count} seat",
			many: "{count} seats",
		},
		joker: {
			one: "{count} joker",
			many: "{count} jokers",
		},
		hardCard: {
			one: "{count} hard card",
			many: "{count} hard cards",
		},
	},
	"last-card": {
		goal: "Empty your hand to win.",
		opening: "Each seat gets {openingHandSize}. The starter plays any card.",
		follow: "Follow the top card's suit, or the suit marked in its corner.",
		fit: "{play} a card of that suit or of the same rank as the last card that counted, and answer it. A joker fits any suit.",
		draw: "If no card fits, draw until you get a card that does.",
		decks:
			"When a deck runs out, the pile is shuffled to make the next deck. The game ends with the last deck.",
		jack: "A right jack sets its suit and skips {jackSkipCount}.",
		queen:
			"A right queen sets its suit. If you have cards left, choose {queenExtraCount} to drop on the pile. It asks no question.",
		king: "A right king sets its suit, and the next seat draws {kingDrawCount} before their turn. A missed king makes you take {kingDrawCount}.",
		ace: "A right ace sets its suit and reverses play. With {aceReplaySeatCount}, you play again.",
		joker:
			"The deck has {jokerCount}. Answer right and choose the next suit if you have cards left.",
		win: "Empty your hand to finish. Every seat that has not played in the current round plays once, in the current direction. Jack and ace cannot skip or reverse that order. With {aceReplaySeatCount}, a right jack or ace lets the same seat play again.",
		rank: "Finishers rank highest, then more right answers. Equal seats share a place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place.",
	},
	ladder: {
		goal: "Reach the top to win.",
		height: "Choose {lowHeight}, {middleHeight} or {highHeight} rungs.",
		opening: "Each seat starts at the base with {openingHandSize}.",
		draw: "With an empty hand, draw a card.",
		decks:
			"When a deck runs out, the pile is shuffled to make the next deck. The game ends with the last deck.",
		choose:
			"{play} any card and answer it: right moves you up its rungs, wrong or late moves you down, never below the base.",
		number:
			"A number card moves you {numberWeight} and asks a simple question. {harder}",
		court: "A court card moves you {courtWeight} and asks a middle question.",
		ace: "An ace moves you {aceWeight} and asks a hard question.",
		top: "Reach the top to finish. The seats after you, up to the starter, still play.",
		rank: "The higher rung ranks higher, then more right answers. Equal seats share a place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place.",
		harder:
			"No simple question free? A number card takes a harder question. It still moves you {numberWeight}.",
	},
	flash: {
		goal: "Finish with the most points.",
		board:
			"A board holds {forSeats1} cards, {forSeats3} with {seat3} seats. With {seat4} seats, play {boards4} boards.",
		chooseCard:
			"{pick} a lit card and answer it: right adds its points, wrong or late subtracts its points, down to zero. Choose an answer or say it aloud.",
		end: "The game ends with the last board.",
		rank: "More points rank higher, then more right answers. Equal seats share a place.",
	},
	collect: {
		game: {
			goal: "Fill the {fixedListEntries} places on your list.",
			opening:
				"Each seat gets {handSize} cards and a list of {fixedListEntries} services. Your opening hand has none of the listed services and no joker.",
			targets:
				"A card with a service fills its place, and a joker fills any place.",
		},
		turn: {
			play: "{play} a card that leaves your filled places intact and answer it: right swaps it for the deck's top card. Wrong or late keeps your card and burns the deck's top card.",
		},
		knowing: {
			joker:
				"Any of the {jokerCount} jokers fills a missing place on your list and asks a hard question.",
		},
		end: {
			decks:
				"When a deck runs out, the pile is shuffled to make the next deck. The game ends with the last deck.",
			win: "Fill your list to finish. The seats after you, up to the starter, still play.",
			rank: "More filled places rank higher, then more right answers. Equal seats share a place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place.",
		},
	},
};
