export default {
	// The reference width scales the model where type, drawings and fixed furniture permit it.
	designWidth: 1440,
	// Shorter boxes take the low card width after accounting for the table scale.
	lowTableBelow: 790,
	// The fit tries smaller widths when the fixed furniture and longest hands need room.
	cardSteps: [136, 120, 112, 104, 96, 84, 72],
	// Keep enough face width for the rank and suit to be read.
	leastCardWidth: 84,
	// Cards keep their five-to-seven proportions.
	cardHeightShare: 1.4,
	// Keep the whole corner tab visible even after tilt. The same strip bounds waiting Collect marks.
	leastStepShare: 0.295,
	// A hand uses its resting step while the lane has room.
	waitingStepShare: 0.33,
	// The hand in turn grows along the same outer edge or centre as a waiting hand.
	turnCardShare: 1.1,
	// The smallest desktop table the layout supports.
	leastBox: {
		width: 1024,
		height: 600,
	},
	// Proof covers tall and low tables, the owners' screen, and both tall and least 1024 px boxes.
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
	// The plate and its gap reserve room inside the lane where the seat meets the hand.
	plate: {
		width: 265,
		sideWidth: 236,
		widthLeast: 216,
		height: 72,
		gapBeside: 20,
	},
	// The pool widens past the deck stack. All pools follow the lantern's flat proportions.
	turnLight: {
		padShare: 0.5,
		deckPadShare: 0.12,
		deckWidenShare: 1.15,
		poolHeightShare: 0.61,
	},
	// The title and tools reserve their rectangles from plates and the board.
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
	// The heap reserves room through every turn. It spreads into spare room when the hands leave it. The lantern's foot meets its light at the deck's middle line, at y=87 of the 60 × 92 drawing. The take arrow stands one air gap above the deck.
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
	// These boxes reserve room for the owl, hedgehog and mushroom around the table's edges.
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
	// Different objects need clear physical pixels between them on the stump.
	air: 16,
	// The outer cards keep their edges straight. The remaining cards can turn or shift by these limits.
	cardTilt: {
		turn: 2,
		shift: 0,
		shiftAcross: 3,
	},
	// This clearance keeps the acting card at 107.33 px on the 1288 × 607 table and 136 px on the 1440 × 847 table. A 26 px gap drops the shorter table to a 100.18 px card.
	airToMiddle: 25,
	// These plate dimensions stay in physical pixels as the table narrows.
	realSizeKeys: ["width", "sideWidth", "height", "gapBeside"],
	// The model and page reserve the same dimensions for the progress bar.
	plateBar: {
		offset: 4,
		rungOffset: 2,
		icon: 30,
		markGap: 7,
		mark: 3,
	},
	// Top and foot hands reach wider where the class allows it. Stacked cards use a fixed face width.
	hand: {
		cardWidth: {
			tall: 136,
			low: 120,
		},
		axisHandWidth: 460,
		waitingShare: 0.82,
		stackedCardWidth: 104,
		reachShare: 1,
	},
	// Seat order runs clockwise from seat 1 at the bottom; place bearings run clockwise from straight up. Three seats keep the four-seat places without the right seat. The top shift holds at every seat count, giving the top hand one lane. The foot and side seats take shifts only at four. The ring reserves room for the longest acting and waiting hands, keeping the six dealt cards at one acting size wherever the turn starts.
	seats: {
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
		ring: {
			inset: 5,
			longestInTurn: 12,
			longestWaiting: 20,
			dealtHand: 6,
			topRise: 15,
			sideApproach: 1,
		},
	},
	// Apply these overrides after the common table values. Screen width bounds live in screen-classes.mjs.
	screenClasses: {
		phone: { arrangement: "stacked" },
		tablet: { arrangement: "unfitted" },
		"small-desktop": {
			arrangement: "placed",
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
		desktop: {
			arrangement: "placed",
			hand: {
				reachShare: 1.3,
			},
		},
	},
};
