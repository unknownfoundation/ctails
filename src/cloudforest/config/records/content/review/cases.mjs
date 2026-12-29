export default {
  "title": "Cloud Forest review cases",
  "cases": [
    {
      "id": "S1.01",
      "title": "Published search",
      "source": "Table requirements",
      "words": "",
      "verdict": "Open the reference search and find a service by name.",
      "state": "../cloudsoup/index.html",
      "group": "Build"
    },
    {
      "id": "S1.02",
      "title": "Reloading an old page",
      "source": "Table requirements",
      "words": "",
      "verdict": "A tab on an earlier build can reload once for each page.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S1.03",
      "title": "Invalid build values",
      "source": "Table requirements",
      "words": "",
      "verdict": "An invalid build value leaves the page open.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S1.04",
      "title": "Reloading without storage",
      "source": "Table requirements",
      "words": "",
      "verdict": "A failed update check leaves the current page usable.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S1.05",
      "title": "Publish destination",
      "source": "Table requirements",
      "words": "",
      "verdict": "Publishing protects the source folder.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S1.06",
      "title": "Renamed page links",
      "source": "Table requirements",
      "words": "",
      "verdict": "Local links still open after publishing.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S1.07",
      "title": "Card height at the change of turn",
      "source": "Owner, translated",
      "words": "One card came forward before I pressed anything. The cards should stay in place.",
      "verdict": "Start the game and pass a turn with the pointer clear of the hand. All cards rest in their row. Point to a playable card or tab to it to raise it.",
      "state": "?screen=setup&step=game&game=last-card",
      "group": "Motion"
    },
    {
      "id": "S1.08",
      "title": "Gold edges on playable cards",
      "source": "Owner, translated",
      "words": "Every card I can play should have a yellow outline, and the current player’s profile should have the same outline.",
      "verdict": "Compare the edge of each playable card with the acting seat’s plate. Their colour and width match.",
      "state": "?screen=table&game=flash&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S1.09",
      "title": "A card arriving in a hand",
      "source": "Owner, translated",
      "words": "Its ghost appears in the hand before the card flies in.",
      "verdict": "Press Start. Watch each destination during the deal. The face appears there only when its flying copy lands.",
      "state": "?screen=setup&step=game&game=collect",
      "group": "Motion"
    },
    {
      "id": "S1.10",
      "title": "Empty saved pile",
      "source": "Table requirements",
      "words": "",
      "verdict": "Restore a table before its first play. The owl invites any card.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Saved progress"
    },
    {
      "id": "S1.11",
      "title": "Saved follow suit",
      "source": "Table requirements",
      "words": "",
      "verdict": "A saved settled play must have a suit to follow.",
      "state": "?screen=table&game=last-card&state=suit-choice",
      "group": "Saved progress"
    },
    {
      "id": "S1.12",
      "title": "Portraits in the owl’s verdict",
      "source": "Owner, translated",
      "words": "The owl’s first message has a name instead of an icon. That should be consistent here too.",
      "verdict": "The owl shows the answerer’s portrait at the verdict and the acting seat’s portrait where it tells that player to continue.",
      "state": "?screen=table&game=ladder&state=rung-up",
      "group": "Cycle"
    },
    {
      "id": "S1.13",
      "title": "The opening play",
      "source": "Review U02",
      "words": "The opening prompt tells the starter to follow a missing suit.",
      "verdict": "Press Start and wait for the deal to finish. The owl invites the starter to play any card. The line has no suit sign.",
      "state": "?screen=setup&step=game&game=last-card",
      "group": "Cycle"
    },
    {
      "id": "S1.14",
      "title": "Filled suit signs",
      "source": "Owner, translated",
      "words": "Every suit sign is filled with the suit colour, with white lines, everywhere.",
      "verdict": "Each suit button shows a filled sign with white lines. The signs beside missed answers use the same drawing at the end of the game.",
      "state": "?screen=table&game=last-card&state=suit-choice",
      "group": "Deck and pile"
    },
    {
      "id": "S1.15",
      "title": "Returning turn light",
      "source": "Table requirements",
      "words": "",
      "verdict": "Pass a turn away and back. The light returns to the active seat.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Motion"
    },
    {
      "id": "S1.16",
      "title": "Card text size",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the rank and caption at both widths.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S1.17",
      "title": "Table combinations",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the table with different numbers of seats.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S1.18",
      "title": "Review captures",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the layout of a review position at both widths.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S1.19",
      "title": "Review cases",
      "source": "Table requirements",
      "words": "",
      "verdict": "Follow a case link to inspect its table.",
      "state": "review-cases.html",
      "group": "Build"
    },
    {
      "id": "S2.01",
      "title": "The turn cycle",
      "source": "Table requirements",
      "words": "",
      "verdict": "Play a card, answer, and continue to the next legal move.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S2.02",
      "title": "Table state",
      "source": "Table requirements",
      "words": "",
      "verdict": "Resume a paused game at the same turn.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S2.03",
      "title": "Taking owed cards",
      "source": "Table requirements",
      "words": "",
      "verdict": "Take the king’s two cards before the next search.",
      "state": "?screen=table&game=last-card&state=king-debt",
      "group": "Deck and pile"
    },
    {
      "id": "S2.04",
      "title": "Rebuilding the deck",
      "source": "Table requirements",
      "words": "",
      "verdict": "Watch the spent pile return to the deck.",
      "state": "?screen=table&game=last-card&state=deck-shuffled",
      "group": "Deck and pile"
    },
    {
      "id": "S2.05",
      "title": "Question on a drawn card",
      "source": "Table requirements",
      "words": "",
      "verdict": "Take a card and open its question on the next play.",
      "state": "?screen=table&game=last-card&state=question",
      "group": "Cycle"
    },
    {
      "id": "S2.06",
      "title": "Game rules",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read a game’s rules before starting.",
      "state": "?screen=setup&step=game&game=last-card",
      "group": "Cycle"
    },
    {
      "id": "S2.07",
      "title": "Last card effects",
      "source": "Table requirements",
      "words": "",
      "verdict": "Answer a king and watch who takes the cards.",
      "state": "?screen=table&game=last-card&state=king-debt",
      "group": "Cycle"
    },
    {
      "id": "S2.08",
      "title": "Ladder draws",
      "source": "Table requirements",
      "words": "",
      "verdict": "An empty Ladder hand takes one card.",
      "state": "?screen=table&game=ladder&state=must-draw",
      "group": "Cycle"
    },
    {
      "id": "S2.09",
      "title": "Collect exchanges",
      "source": "Table requirements",
      "words": "",
      "verdict": "Exchange with a neighbour and let that seat refill.",
      "state": "?screen=table&game=collect&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S2.10",
      "title": "Finishing the round",
      "source": "Table requirements",
      "words": "",
      "verdict": "Play the remaining turns after a seat reaches its goal.",
      "state": "?screen=table&game=last-card&state=last-round",
      "group": "Ends and standings"
    },
    {
      "id": "S2.11",
      "title": "Saved tables",
      "source": "Table requirements",
      "words": "",
      "verdict": "Restore the table and resume from Pause.",
      "state": "?screen=table&game=last-card&state=question&pause=pressed",
      "group": "Saved progress"
    },
    {
      "id": "S2.12",
      "title": "Playing a review",
      "source": "Table requirements",
      "words": "",
      "verdict": "Press a control in the review position to continue playing.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S2.13",
      "title": "Cycle positions",
      "source": "Table requirements",
      "words": "",
      "verdict": "Start from a debt, an empty deck, or a finishing round.",
      "state": "?screen=table&game=last-card&state=must-draw",
      "group": "Cycle"
    },
    {
      "id": "S2.14",
      "title": "End rankings",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare equal places at the ends of the game.",
      "state": "?screen=end&game=last-card",
      "group": "Ends and standings"
    },
    {
      "id": "S2.15",
      "title": "Complete games",
      "source": "Table requirements",
      "words": "",
      "verdict": "Play out the finishing round.",
      "state": "?screen=table&game=last-card&state=last-round",
      "group": "Cycle"
    },
    {
      "id": "S2.16",
      "title": "Rule settings",
      "source": "Table requirements",
      "words": "",
      "verdict": "Open the settings for the game.",
      "state": "?screen=setup&step=game&game=last-card",
      "group": "Cycle"
    },
    {
      "id": "S2.17",
      "title": "Flash board",
      "source": "Table requirements",
      "words": "",
      "verdict": "Turn over a Flash card and judge its answer.",
      "state": "?screen=table&game=flash&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S3.01",
      "title": "Table controls",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the owl and press the indicated control.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S3.02",
      "title": "Card flights",
      "source": "Table requirements",
      "words": "",
      "verdict": "Watch the face cross from stock to hand.",
      "state": "?screen=setup&step=game&game=last-card",
      "group": "Motion"
    },
    {
      "id": "S3.03",
      "title": "Landing a card",
      "source": "Table requirements",
      "words": "",
      "verdict": "The receiving hand reveals the card when it lands.",
      "state": "?screen=table&game=last-card&state=must-draw",
      "group": "Motion"
    },
    {
      "id": "S3.04",
      "title": "Taking a card",
      "source": "Table requirements",
      "words": "",
      "verdict": "Press the outlined stock when a take is due.",
      "state": "?screen=table&game=last-card&state=must-draw",
      "group": "Deck and pile"
    },
    {
      "id": "S3.05",
      "title": "Following suit",
      "source": "Table requirements",
      "words": "",
      "verdict": "Name a suit and find its mark on the joker.",
      "state": "?screen=table&game=last-card&state=suit-choice",
      "group": "Deck and pile"
    },
    {
      "id": "S3.06",
      "title": "Deck counts",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the remaining cards on the front back.",
      "state": "?screen=table&game=last-card&state=last-deck",
      "group": "Deck and pile"
    },
    {
      "id": "S3.07",
      "title": "Shuffle and count",
      "source": "Table requirements",
      "words": "",
      "verdict": "Watch the shuffle and listen for the count after the lay.",
      "state": "?screen=table&game=last-card&state=deck-shuffled",
      "group": "Motion"
    },
    {
      "id": "S3.08",
      "title": "Pausing a shuffle",
      "source": "Table requirements",
      "words": "",
      "verdict": "Pause a shuffle and resume from the held instant.",
      "state": "?screen=table&game=last-card&state=deck-shuffled&shuffle-time=500",
      "group": "Motion"
    },
    {
      "id": "S3.09",
      "title": "Starting the answer clock",
      "source": "Table requirements",
      "words": "",
      "verdict": "Watch the answer clock after a played card lands.",
      "state": "?screen=table&game=last-card&state=question",
      "group": "Cycle"
    },
    {
      "id": "S3.10",
      "title": "The owl’s prompt",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the owl before and after a turn.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S3.11",
      "title": "Game views",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the result of a Collect exchange.",
      "state": "?screen=table&game=collect&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S3.12",
      "title": "Lost progress",
      "source": "Table requirements",
      "words": "",
      "verdict": "Restore an incompatible saved table and acknowledge the loss.",
      "state": "?screen=table&game=last-card&state=your-turn&notice=progress-lost",
      "group": "Saved progress"
    },
    {
      "id": "S3.13",
      "title": "Review positions",
      "source": "Table requirements",
      "words": "",
      "verdict": "Continue play from a position opened by address.",
      "state": "?screen=table&game=last-card&state=must-draw",
      "group": "Cycle"
    },
    {
      "id": "S3.14",
      "title": "Page weight",
      "source": "Table requirements",
      "words": "",
      "verdict": "Open the table and inspect its first load.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Build"
    },
    {
      "id": "S3.15",
      "title": "Playing a Ladder card",
      "source": "Table requirements",
      "words": "",
      "verdict": "Press a fitting Ladder card to play it.",
      "state": "?screen=table&game=ladder&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "S4.01",
      "title": "The table at two widths",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the table at desktop and phone widths.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.02",
      "title": "Seat anchors",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the seat anchors with one to four players.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.03",
      "title": "Space between objects",
      "source": "Table requirements",
      "words": "",
      "verdict": "Check the gap between each hand and the middle.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.04",
      "title": "Side seats",
      "source": "Table requirements",
      "words": "",
      "verdict": "Check the side plates against the rim.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.05",
      "title": "Top hand",
      "source": "Table requirements",
      "words": "",
      "verdict": "Inspect the top hand beside its plate.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.06",
      "title": "Waiting hands",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the size of acting and waiting hands.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.07",
      "title": "Laid cards",
      "source": "Table requirements",
      "words": "",
      "verdict": "Inspect the small turns of cards in a hand.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.08",
      "title": "Owl and speech",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the speech beside the owl.",
      "state": "?screen=table&game=collect&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.09",
      "title": "Ladder plates",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the rung and its progress bar.",
      "state": "?screen=table&game=ladder&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.10",
      "title": "Screen classes",
      "source": "Table requirements",
      "words": "",
      "verdict": "Resize across the four screen classes.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.11",
      "title": "Phone hands",
      "source": "Table requirements",
      "words": "",
      "verdict": "Open and scroll a hand on a phone.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Phone"
    },
    {
      "id": "S4.12",
      "title": "Hand scrolling",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare short hands and hands that need a rail.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Phone"
    },
    {
      "id": "S4.13",
      "title": "Table composition",
      "source": "Table requirements",
      "words": "",
      "verdict": "Inspect the centre, plates and hands as a turn passes.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.14",
      "title": "Shared placement",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare Flash and the seated games.",
      "state": "?screen=table&game=flash&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S4.15",
      "title": "Layout measurements",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare the rendered table across widths.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S5.01",
      "title": "Take arrow",
      "source": "Owner, translated",
      "words": "Above the deck, moving up and down. Show it only when a player needs to draw.",
      "verdict": "Press the outlined deck when the gold arrow appears.",
      "state": "?screen=table&game=last-card&state=must-draw",
      "group": "Deck and pile"
    },
    {
      "id": "S5.02",
      "title": "Shuffle at the deck",
      "source": "Owner, translated",
      "words": "The shuffle is under the pile where the cards are played. The played cards should disappear, except the last one.",
      "verdict": "Watch the lower pile cards shuffle at the deck.",
      "state": "?screen=table&game=last-card&state=deck-shuffled&shuffle-time=500",
      "group": "Motion"
    },
    {
      "id": "S5.03",
      "title": "Suit icons",
      "source": "Owner, translated",
      "words": "The suits already have icons. They don’t need their names printed as well.",
      "verdict": "Read a face’s area and identify its suit by its icon.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Deck and pile"
    },
    {
      "id": "S5.04",
      "title": "Joker’s named suit",
      "source": "Owner, translated",
      "words": "I thought we had dropped the suit disc.",
      "verdict": "Choose Leaf. Find the Leaf sign on the joker and hear it in the pile’s name.",
      "state": "?screen=table&game=last-card&state=suit-choice",
      "group": "Deck and pile"
    },
    {
      "id": "S5.05",
      "title": "One stump per player",
      "source": "Owner, translated",
      "words": "One stump per player. I would remove the yellow ring from the winner.",
      "verdict": "Compare one stump per player at equal and unequal places.",
      "state": "?screen=end&game=collect&seats=4&finish=decks-empty&places=two-share-first",
      "group": "Ends and standings"
    },
    {
      "id": "S5.06",
      "title": "Winners’ animation",
      "source": "Owner, translated",
      "words": "Remove the animations from the stumps. Leave them only on the winner.",
      "verdict": "Play the ceremony and watch the winners.",
      "state": "?screen=end&game=last-card&awards=given",
      "group": "Ends and standings"
    },
    {
      "id": "S5.07",
      "title": "Shared-first wording",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the owl after two players share first.",
      "state": "?screen=end&game=collect&seats=4&finish=decks-empty&places=two-share-first",
      "group": "Ends and standings"
    },
    {
      "id": "S5.08",
      "title": "End outcomes",
      "source": "Owner, translated",
      "words": "End pages for different cases, including ties and one, two, three or four players.",
      "verdict": "Choose a game, seat count and outcome in the Ends table.",
      "state": "review-cases.html",
      "group": "Ends and standings"
    },
    {
      "id": "S5.09",
      "title": "Review catalogue",
      "source": "Owner, translated",
      "words": "I need to understand what changed and where to check it.",
      "verdict": "Open any case in the catalogue.",
      "state": "review-cases.html",
      "group": "Build"
    },
    {
      "id": "S5.10",
      "title": "Build in the footer",
      "source": "Owner, translated",
      "words": "Maybe in the footer?",
      "verdict": "Read the date and revision in the footer of a build supplied with both.",
      "state": "../cloudsoup/index.html",
      "group": "Build"
    },
    {
      "id": "S5.11",
      "title": "Saved quiz progress",
      "source": "Owner, translated",
      "words": "Just a dialog saying the saved progress was lost.",
      "verdict": "Acknowledge the notice to start with a fresh quiz history.",
      "state": "../cloudballoon/index.html?screen=home&notice=progress-lost",
      "group": "Saved progress"
    },
    {
      "id": "S5.12",
      "title": "Flash plates",
      "source": "Table requirements",
      "words": "",
      "verdict": "Compare plates beside a twenty- or thirty-card Flash board.",
      "state": "?screen=table&game=flash&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S5.13",
      "title": "Rungs and seat anchors",
      "source": "Table requirements",
      "words": "",
      "verdict": "Read the rung bar, compare seat anchors and check the owl on a phone.",
      "state": "?screen=table&game=ladder&state=your-turn",
      "group": "Layout"
    },
    {
      "id": "S5.14",
      "title": "Earlier table cases",
      "source": "Table requirements",
      "words": "",
      "verdict": "Open an earlier case at either width.",
      "state": "?screen=table&game=last-card&state=your-turn",
      "group": "Cycle"
    },
    {
      "id": "P24",
      "title": "Storage unavailable",
      "source": "Table requirements",
      "words": "",
      "verdict": "Dismiss the notice that the browser cannot save this game.",
      "state": "?screen=home&notice=storage-unavailable",
      "group": "Saved progress"
    }
  ],
  "ends": {
    "title": "Ends",
    "columns": [
      "Game",
      "Seats",
      "End",
      "Outcome"
    ]
  }
};
