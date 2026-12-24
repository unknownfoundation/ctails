export default {
	comments: {
		bark: "The stump's bark ellipse as shares of the table's box (the drawing stump.svg stretched to it): where seats, rows and cards are held inside. Read by managers/scene/table-layout.mjs.",
		designWidth:
			"The table width the numbers below are drawn for, in px; a narrower table is the same table made smaller by the share, with what words and drawings fix (plates, labels, head, creatures, board lanes) at its real size. Read by managers/scene/table-layout.mjs.",
		lowTableBelow:
			"A table box shorter than this, in px of the model's box, takes each game's low card width. Read by managers/scene/table-layout.mjs.",
		cardSteps:
			"The widths features/table/managers/table-layout.mjs tries when the fixed furniture and the longest hands need more room.",
		leastCardWidth:
			"The lower bound for the model's smaller card steps, in physical pixels.",
		cardHeightShare:
			"A card's height as a share of its width (5 by 7). Read by managers/scene/table-layout.mjs.",
		hand: "features/table/managers/seats.mjs uses this face width for a stacked hand unless its game specifies a width.",
		plate:
			"features/table/managers/table-layout.mjs uses the plate height, the axis and side widths, and the gap beside an axis hand to reserve each seat's space.",
		turnLight:
			"features/table/managers/seats.mjs paints the spotlight from the hand bounds enlarged by managers/scene/table-layout.mjs. deckPadShare widens the deck's pool past its card's height by this share. deckWidenShare scales the pool so it reaches past the deck's own stack. poolHeightShare is every pool's height as a share of its width, the lantern's and the cards' alike, so all the light lies on the table as one flat shape.",
		head: "The boxes of the game's title (from the left) and of the tools (from the right), in px, which no plate or board may cover. Read by managers/scene/table-layout.mjs.",
		centre:
			"The middle reserves the deck, pile and lantern through every turn. spreadGapShare sets the preferred air when it fits inside the space the hands leave. The lantern's light lies level with the deck, opposite it; the lantern stands with its foot on the light's centre, lanternFootShare of its width below its own middle (the foot at y=87 of the 60 × 92 drawing), read by features/table/managers/table-layout.mjs and, through the page's head, by views/table/pile.css. deckArrow sets the width and vertical travel of the take arrow; it stands one air gap above the deck.",
		places:
			"Seat directions measured clockwise from the top of the common ring.",
		seatPlaces:
			"The places of the seats, first seat first, for each count of seats; three seats sit as four do, with no right seat. Read by managers/scene/table-layout.mjs.",
		creatures:
			"Where the owl, the hedgehog and the mushroom stand, in px from the table's edges, and their size. Read by managers/scene/table-layout.mjs.",
		games:
			"features/table/managers/table-layout.mjs uses the reference hand and Flash board dimensions; a large Flash board on a desktop lays in whichever of its wideColumnChoices gives the largest card; Flash's endPlateAir is the clear space, in physical pixels, between its board and the top and foot plates, the board standing midway between them; features/table/managers/seats.mjs reads the phone overrides.",
		waitingStepShare:
			"features/table/managers/table-layout.mjs lays every hand at this share of its card width while the lane has room.",
		turnCardShare:
			"features/table/managers/table-layout.mjs lays the hand in turn at this share of every other hand's card size, at the same outer edge or centre.",
		seatShifts:
			"Slight offsets for four seats; the top seat takes its offset at every count of seats, so its hand keeps one lane and every count of seats one card size. The foot and side seats of smaller tables stay on the cardinal axes.",
		referenceGame:
			"The seated games share this game's face sizes, exposed corners and free hand spacing in managers/scene/table-layout.mjs.",
		leastBox:
			"The smallest desktop table the layout supports, in px (a 1366x768 laptop's table is about 1366x604). Read by the layout's model test.",
		proofBoxes:
			"The table boxes the layout's model test walks every rule on, in px: tall and low at 1440, the owners' screen, 1024 tall and least. Read by tests/unit/cloudforest/table-layout-rules.test.mjs.",

		desktopHands:
			"On a desktop screen (screenClass) features/table/managers/table-layout.mjs gives the top and foot hands reachShare of axisHandWidth, so every hand, which shares the narrowest seat's lane, holds more cards before it scrolls; a smaller desktop keeps axisHandWidth, where a wider reach would narrow the side hands.",
		leastStepShare:
			"features/table/managers/table-layout.mjs closes a full hand no further than this share of its card width, keeping the whole corner tab visible even after tilt. The same strip bounds the icons of Collect's waiting hands in views/table/seat.css.",
		ring: "The 32,256-table composition test keeps clearance at a 15 px top rise and full side travel. The model reserves lanes for the longest acting and waiting hands. dealtHand is the longest hand any game deals (every game deals six): the card size is chosen so that a hand of it, in turn at any seat, lies at the turn's larger size, so the seat in turn has the same larger cards in every game.",
		air: "Clear space in physical pixels between separate objects on the stump.",
		airToMiddle:
			"The 32,256-table table-composition matrix clears 25 px between a painted hand and the middle. This keeps the acting card at 107.33 px on the 1288 × 607 table and 136 px on the 1440 × 847 table. At 26 px the shorter table drops to a 100.18 px card.",
		cardTilt:
			"Maximum turn in degrees, vertical shift and waiting horizontal shift in pixels. The two outer cards keep their edges straight.",
		plateBar:
			"features/table/managers/table-layout.mjs reserves these lengths beneath a plate. pages/document-head.mjs supplies the same dimensions to the progress bars.",
		screenClasses:
			"Table dimensions specific to a screen class. The class bounds live in screen-classes.json.",
		realSizeKeys:
			"Plate dimensions and gaps held in real pixels when the table narrows.",
	},
	bark: {
		centreX: 0.5,
		centreY: 0.525,
		radiusX: 0.456667,
		radiusY: 0.465,
	},
	designWidth: 1440,
	lowTableBelow: 790,
	cardSteps: [136, 120, 112, 104, 96, 84, 72],
	leastCardWidth: 84,
	cardHeightShare: 1.4,
	hand: {
		phoneWidth: 104,
	},
	leastStepShare: 0.295,
	desktopHands: {
		screenClass: "desktop",
		reachShare: 1.3,
	},

	waitingStepShare: 0.33,
	turnCardShare: 1.1,
	referenceGame: "last-card",
	leastBox: {
		width: 1024,
		height: 600,
	},
	proofBoxes: [
		{
			width: 1440,
			height: 847,
		},
		{
			width: 1440,
			height: 600,
		},
		{
			width: 1288,
			height: 607,
		},
		{
			width: 1024,
			height: 715,
		},
		{
			width: 1024,
			height: 600,
		},
	],
	plate: {
		width: 265,
		sideWidth: 236,
		widthLeast: 216,
		height: 72,
		gapBeside: 20,
	},
	turnLight: {
		padShare: 0.5,
		deckPadShare: 0.12,
		deckWidenShare: 1.15,
		poolHeightShare: 0.61,
	},
	head: {
		title: {
			left: 24,
			top: 16,
			width: 212,
			height: 100,
		},
		tools: {
			right: 24,
			top: 16,
			width: 370,
			height: 48,
		},
	},
	centre: {
		topClearance: 3,
		labelHeight: 0,
		gapShare: 0.2353,
		spreadGapShare: 0.4,
		stackedGap: 28,
		lanternShare: 0.75,
		lanternAspect: 1.5333,
		lanternFootShare: 0.6833,
		deckArrow: {
			size: 24,
			travel: 4,
		},
	},
	places: {
		foot: {
			angle: 180,
		},
		top: {
			angle: 0,
		},
		left: {
			angle: 270,
		},
		right: {
			angle: 90,
		},
	},
	seatShifts: {
		forSeats2: {
			top: {
				dx: 10,
				dy: -4,
				rotate: 1,
			},
		},
		forSeats3: {
			top: {
				dx: 10,
				dy: -4,
				rotate: 1,
			},
		},
		forSeats4: {
			foot: {
				dx: -10,
				dy: 4,
				rotate: -1.2,
			},
			top: {
				dx: 10,
				dy: -4,
				rotate: 1,
			},
			left: {
				dx: 6,
				dy: 10,
				rotate: 0.8,
			},
			right: {
				dx: -6,
				dy: 10,
				rotate: -0.8,
			},
		},
	},
	seatPlaces: {
		forSeats1: ["foot"],
		forSeats2: ["foot", "top"],
		forSeats3: ["foot", "left", "top"],
		forSeats4: ["foot", "left", "top", "right"],
	},
	creatures: {
		size: 72,
		owl: {
			right: 64,
			top: 88,
			speech: {
				width: 264,
				height: 48,
				top: 12,
				gap: 8,
			},
		},
		hedgehog: {
			left: 29,
			bottom: 12,
		},
		mushroom: {
			right: 29,
			bottom: 12,
		},
	},
	games: {
		"last-card": {
			cardWidth: {
				tall: 136,
				low: 120,
			},
			axisHandWidth: 460,
			waitingShare: 0.82,
		},
		collect: {
			phoneCardWidth: 96,
			plateBar: true,
		},
		ladder: {
			plateBar: true,
		},
		flash: {
			endPlateAir: 32,
			cardWidth: {
				tall: 100,
				low: 84,
			},
			board: {
				phoneColumns: 4,
				phoneCardWidth: 79,
				phoneGap: 6,
				columns: 5,
				rows: 4,
				gap: 8,
				large: {
					columns: 6,
					wideColumnChoices: [10, 8, 6],
					cardWidth: 100,
					gap: 6,
				},
			},
		},
	},
	ring: {
		inset: 5,
		longestInTurn: 12,
		longestWaiting: 20,
		dealtHand: 6,
		topRise: 15,
		sideApproach: 1,
	},
	air: 16,
	cardTilt: {
		turn: 2,
		shift: 0,
		shiftAcross: 3,
	},
	airToMiddle: 25,
	screenClasses: [
		{
			name: "small-desktop",
			table: {
				head: {
					title: {
						width: 168,
						height: 96,
					},
					tools: {
						width: 190,
					},
				},
				plate: {
					width: 184,
					sideWidth: 216,
				},
				creatures: {
					owl: {
						right: 24,
						top: 80,
					},
					hedgehog: {
						left: 8,
					},
				},
			},
		},
	],
	realSizeKeys: ["width", "sideWidth", "height", "gapBeside"],
	plateBar: {
		offset: 4,
		rungOffset: 2,
		icon: 30,
		markGap: 7,
		mark: 3,
	},
};
