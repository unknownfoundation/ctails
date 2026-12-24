export default {
	setup: {
		ready: [
			"Ready? Start the game.",
			"All seated. Start the game.",
			"Choose your settings, then Start the game.",
		],
		blocked: [
			"This setup can't start. Change it.",
			"Try another setup before you start.",
			"The table won't start like this. Check the settings.",
		],
	},
	dealing: [
		"{name} You start. Wait for the deal.",
		"{name} Sit tight while the cards come round.",
		"{name} Get ready to go first. The cards are coming.",
	],
	choose: [
		"{name} Choose a card. {detail}",
		"{name} Pick a card. {detail}",
		"{name} One card from your hand, please. {detail}",
	],
	draw: [
		"{name} Draw a card. {detail}",
		"{name} Try your luck on the deck. {detail}",
		"{name} Take a card from the deck. {detail}",
	],
	source: [
		"{name} Play a card you don't need. {detail}",
		"{name} Give up a card your list can spare. {detail}",
		"{name} Answer a card you can lose. {detail}",
	],
	question: {
		pick: [
			"{name} Pick your answer. {detail}",
			"{name} Pick an answer and then press Choose. {detail}",
			"{name} Make your pick and stand by it. {detail}",
		],
		aloud: [
			"{name} Say it out loud and then show the answer. {detail}",
			"{name} Out loud first. No peeking. {detail}",
			"{name} Say it first. Then show the answer. {detail}",
		],
	},
	shown: [
		"{name} Mark your answer. {detail}",
		"{name} Mark it carefully. {detail}",
		"{name} Read the answer and mark yours. {detail}",
	],
	verdict: {
		right: [
			"{answerer}{flashScore} You got it right. Press Continue.",
			"{answerer}{flashScore} Right answer. Press Continue.",
			"{answerer}{flashScore} You knew that one. Choose Continue.",
		],
		wrong: [
			"{answerer}{flashScore} You missed this one. Check the answer and press Continue.",
			"{answerer}{flashScore} You missed. Read the answer and press Continue.",
			"{answerer}{flashScore} Press Continue to try the next one.",
		],
		late: [
			"{answerer}{flashScore} You ran out of time. Press Continue.",
			"{answerer}{flashScore} Time’s up. Choose Continue.",
			"{answerer}{flashScore} The clock beat you. Press Continue.",
		],
	},
	suit: [
		"{name} Choose the suit to follow.",
		"{name} Name the next suit.",
		"{name} Pick the suit the next seat must follow.",
	],
	remove: [
		"{name} Choose a card to drop.",
		"{name} Pick a card to remove from your hand.",
		"{name} One card leaves your hand. Your pick.",
	],
	continue: [
		"{name} Choose Continue. {detail}",
		"{name} Continue when ready. {detail}",
		"{name} Choose Continue for the next step. {detail}",
	],
	cover: {
		pause: [
			"{name} Choose Play on when you're ready.",
			"{name} The game is paused. Play on when you’re ready.",
			"{name} Both clocks are stopped. Choose Play on.",
		],
		away: [
			"The table misses you. Come back.",
			"The cards won't play themselves. Come back to the table.",
			"Come back to the table to play on.",
		],
		sleep: [
			"Wake the table to play on.",
			"The table nodded off. Wake it to play on.",
			"Wake the table when you're ready.",
		],
		leave: [
			"Keep playing or end this game.",
			"The game waits on you. Keep playing or end it.",
			"Stay at this table or end the game here.",
		],
		restored: [
			"{name} Your table was saved. Choose Play on.",
			"{name} Welcome back. Play on when you’re ready.",
			"{name} Choose Play on to pick up where you left off.",
		],
	},
	detail: {
		suit: "Follow {suit}.",
		rung: "Rung {count}.",
		points:
			"This card adds {count} points for a right answer, or subtracts them for a miss, down to zero.",
		source:
			"Keep the cards that fill your list. Answer right to swap for the deck's top card.",
		joker: "A joker fits too.",
		missDraw: "You take {count} from the top.",
		noPenalty: "The miss drew no cards.",
		drawnForFit: {
			one: "You drew {count} card to find a play.",
			many: "You drew {count} cards to find a play.",
		},
		flashScore: " ({change} points)",
		decksLeft: {
			one: "{count} deck left.",
			many: "{count} decks left.",
		},
		lastDeck: "Last deck.",
	},
	ended: {
		top: [
			"The top rung is reached.",
			"The climb reached the top rung.",
			"The game ended at the top rung.",
		],
		"empty-hand": [
			"The last card is played.",
			"A hand is empty.",
			"The game ended with an empty hand.",
		],
		"decks-spent": [
			"Every deck is played.",
			"The last deck ran out.",
			"No decks are left.",
		],
		"list-met": [
			"The list is full.",
			"The list is complete.",
			"The game ended with a full list.",
		],
		"board-empty": [
			"The board is empty.",
			"Every card on the board is spent.",
			"The game ended with the board cleared.",
		],
	},
	receipt: {
		jack: "{name} Sit this turn out.",
		king: {
			one: "{name} You drew {count} card for the king.",
			many: "{name} You drew {count} cards for the king.",
		},
		kingNone: "{name} You couldn’t draw a card for the king.",
		ace: "Play turns around.",
	},
	flashChoose: [
		"{name} Choose a card from the board.",
		"{name} Pick a card.",
		"{name} Pick your points.",
	],
	table: {
		opening: ["Open with any card", "Any card can start the pile"],
		choose: ["Prove it. Follow {mark}", "No bluffing. Follow {mark}"],
		draw: ["Draw till a {mark} shows", "Keep drawing for a {mark}"],
		missedKing: ["No crown. Draw {count}", "Wrong call. Draw {count}"],
		suit: ["Your call. Pick a suit", "Pick the next suit"],
		ladder: ["Pick a card to climb", "Pick your next rung"],
		source: ["Play one you don't need", "Trade a card away"],
		flash: ["Pick your points", "Pick what it's worth"],
		pause: ["Press Space to play on", "Napping till Space"],
		king: ["Back that king up"],
		takeTwo: ["Take two and then play"],
	},
	pause: {
		peek: [
			"Fallen asleep?",
			"Still there?",
			"Just checking on you",
			"Take your time. I’ll nap",
			"Wake me when you're back",
			"Cards don't play themselves",
		],
		wake: [
			"Stop it",
			"What do you want?",
			"I was asleep",
			"Leave me to nap. Play your cards",
			"Do I poke you?",
		],
	},
	take: {
		king: [
			"{name} Take a card for the king.",
			"{name} Draw from the deck for the king.",
			"{name} Press the deck for the king.",
		],
		missedKing: [
			"{name} Take {count} for the missed king. Your turn passes after the draw.",
			"{name} Draw {count} for the missed king, then your turn passes.",
			"{name} You owe {count} for the missed king. Draw them to finish your turn.",
		],
		penalty: [
			"{name} Draw for the missed answer.",
			"{name} Take the card from the deck.",
			"{name} Press the deck once per card.",
		],
		refill: [
			"{name} Take a card from the deck.",
			"{name} Press the deck for a new card.",
			"{name} The deck owes you a card.",
		],
	},
	round: {
		finishing: [
			"{name} Finish the round.",
			"{name} Play your last turn.",
			"{name} Take one last turn.",
		],
	},
	rebuilt: [
		"The pile makes a fresh deck.",
		"Shuffling the pile.",
		"The cards return to the deck.",
	],
};
