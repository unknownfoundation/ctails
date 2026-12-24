export default {
	// The table is laid out at the 1440 px design frame and scales down from it, never up.
	designWidth: 1440,
	// A table under 790 px tall at design scale takes the low card widths (hands 120, board 84), so both long hands and the heap still fit.
	lowTableBelow: 790,
	// The fit tries smaller widths when the fixed furniture and longest hands need room.
	cardSteps: [136, 120, 112, 104, 96, 84, 72],
	// Keep enough face width for the rank and suit to be read.
	leastCardWidth: 84,
	// A playing card's five-to-seven proportion, so the cards read as a real deck.
	cardHeightShare: 1.4,
	// Keep the whole corner tab visible even after tilt. The same strip bounds waiting Collect marks.
	leastStepShare: 0.295,
	// A waiting hand overlaps at a third of a card, showing each corner and a strip of face while the lane has room.
	waitingStepShare: 0.33,
	// The hand in turn is a tenth larger than a waiting hand so the acting seat stands out; it grows along the same outer edge or centre.
	turnCardShare: 1.1,
	// The smallest desktop box (1024 × 600) the layout is promised to fit without a problem; the layout test sweeps up from it.
	leastBox: {
		width: 1024,
		height: 600,
	},
	// A plate holds the portrait and a name of up to 14 characters: 265 px at top and foot, 236 at the sides, never under 216, 72 px tall and 20 px clear of its hand.
	plate: {
		width: 265,
		sideWidth: 236,
		widthLeast: 216,
		height: 72,
		gapBeside: 20,
	},
	// The turn light spreads half a hand beyond the cards, 12% past the deck and 15% wider, in a flat pool 0.61 as high as it is wide, the lantern's own light shape.
	turnLight: {
		padShare: 0.5,
		deckPadShare: 0.12,
		deckWidenShare: 1.15,
		poolHeightShare: 0.61,
	},
	// The title (212 × 100) and the tools (370 × 48) keep 24 px from the sides and 16 px from the top, and no plate or board enters them.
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
		// The heap keeps 3 px below the top hand's cards so the two never touch.
		topClearance: 3,
		// The deck label reserves no extra height in the current layout.
		labelHeight: 0,
		// The deck–pile gap is 32 px at the full 136 px card (32 ÷ 136 = 0.2353) and scales with the card.
		gapShare: 0.2353,
		// Given spare room, the heap spreads to a gap of 0.4 card (54 px at 136) and no further, so deck and pile still read as one heap.
		spreadGapShare: 0.4,
		// On a phone the stacked heap keeps 28 px between deck and pile.
		stackedGap: 28,
		// The lantern is three quarters of a card wide, smaller than the cards it lights.
		lanternShare: 0.75,
		lanternAspect: 1.5333,
		lanternFootShare: 0.6833,
		// A 24 px take arrow bobbing 4 px, pointing at the deck within one air gap above it.
		deckArrow: {
			size: 24,
			travel: 4,
		},
	},
	// 72 px critters sit in the corners clear of the hands: the owl 64 px from the right and 88 px down, its 264 × 48 speech line 12 px down and 8 px beside it; the hedgehog and mushroom 29 px in and 12 px up from the bottom corners.
	critters: {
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
	// Inner cards of a hand tilt up to 2° and drift up to 3 px across, enough to look hand-held without hiding a corner.
	cardTilt: {
		turn: 2,
		// No along-hand shift keeps the card corners on the same baseline.
		shift: 0,
		shiftAcross: 3,
	},
	// This clearance keeps the acting card at 107.33 px on the 1288 × 607 table and 136 px on the 1440 × 847 table. A 26 px gap drops the shorter table to a 100.18 px card.
	airToMiddle: 25,
	// These plate dimensions stay in physical pixels as the table narrows.
	realSizeKeys: ["width", "sideWidth", "height", "gapBeside"],
	// The progress bar sits 4 px under the plate (the rung bar 2 px), with 30 px service icons and 3 px marks 7 px apart, readable at a glance.
	plateBar: {
		offset: 4,
		rungOffset: 2,
		icon: 30,
		markGap: 7,
		mark: 3,
	},
	// Top and foot hands reach wider where the class allows it. Stacked cards use a fixed face width.
	hand: {
		// Top and foot hands use 136 px cards on a tall table and 120 px on a low one (lowTableBelow).
		cardWidth: {
			tall: 136,
			low: 120,
		},
		// A top or foot hand spreads over 460 px at design scale, about a third of the 1440 frame, leaving the sides to the side seats.
		axisHandWidth: 460,
		// A waiting hand's cards are 82% of the acting size, so the seat in turn stands out.
		waitingShare: 0.82,
		// On a phone, stacked hands use a fixed 104 px card, readable and inside a lane.
		stackedCardWidth: 104,
		reachShare: 1,
	},
	// Seat order runs clockwise from seat 1 at the bottom; place bearings run clockwise from straight up. Three seats keep the four-seat places without the right seat. The top shift holds at every seat count, giving the top hand one lane. The foot and side seats take shifts only at four. The ring reserves room for the longest acting and waiting hands, keeping the dealt hand at one acting size wherever the turn starts.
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
			// Small offsets and turns (at most 10 px and 1.2°) set the seats slightly off the axes so the table looks hand-laid; the top seat keeps its shift at every seat count.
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
			forSeats4: ["foot", "left", "top", "right"],
		},
		ring: {
			// The seat ring runs 5 px inside the stump's edge so the plates sit on the wood.
			inset: 5,
			// Room is kept for a 12-card hand in turn and a 20-card waiting hand, so a long hand still fits without shrinking the dealt hand's acting size.
			longestInTurn: 12,
			longestWaiting: 20,
			// The top seat may lift up to 15 px off the ring when its hand needs the depth.
			topRise: 15,
			// The side seats use the full ring approach, without interpolation toward the axis.
			sideApproach: 1,
		},
	},
	// Apply these overrides after the common table values. Screen width bounds live in screen-classes.mjs.
	screenClasses: {
		phone: { arrangement: "stacked" },
		tablet: { arrangement: "unfitted" },
		// Smaller desktops shrink the furniture and move the critters clear of the smaller hands.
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
			critters: {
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
				// On a desktop a hand may spread 30% wider into spare room.
				reachShare: 1.3,
			},
		},
	},
};
