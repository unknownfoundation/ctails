export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "the board's things, phone first",
				},
				{
					name: "--fam-height",
					$value: "calc(var(--space-8) + var(--surface-hair))",
				},
				{
					name: "--gutter",
					$value: "var(--space-4)",
				},
				{
					name: "--head-height",
					$value: "calc(var(--space-7) + var(--space-2))",
				},
				{
					name: "--default-card-width",
					$value: "calc(var(--space-8) * 2)",
				},
				{
					name: "--table-hand-width",
					$value: "calc(var(--space-8) + var(--space-6) + var(--space-2))",
					$description:
						"The table model sets the full phone card width. On wide tables the layout model sets the card width, including Flash's board.",
				},
				{
					name: "--phone-hand-step",
					$value: "2.5rem",
					$description:
						"The 40 px strip of each overlapping card that stays visible in a phone hand.",
				},
				{
					name: "--hand-gap",
					$value: "calc(var(--space-2) + var(--space-1) / 2)",
					$description:
						"The space between separate cards and below a rail, allowing room for their shadows.",
				},
				{
					name: "--table-card-name-size",
					$value: "var(--game-label-min)",
					$description:
						"the least size of the words on a card of the table: they grow with the card from --card-label-share and never fall under this",
				},
				{
					name: "--card-label-share",
					$value: ".11",
					$type: "number",
					$description:
						"the size of the words on a table card (the kind's label and the caption) as a share of the card's width, never under --table-card-name-size: 15 on the card of 136, 12 from the card of 109 down",
				},
				{
					name: "--card-corner-scale",
					$value: "1.2",
					$type: "number",
					$description:
						"the corner's rank and sign are this many times the size of the words on the card, so they read at arm's length at every step",
				},
				{
					name: "--game-label-min",
					$value: "0.75rem",
				},
				{
					name: "--card-width-deck",
					$value: "var(--space-8)",
				},
				{
					name: "--card-width-pile",
					$value: "calc(var(--space-8) + var(--space-4))",
				},
				{
					name: "--game-portrait",
					$value: "calc(var(--space-6) + var(--space-2))",
				},

				{
					name: "--lamp-width",
					$value: "var(--space-7)",
				},
				{
					name: "--critter-width",
					$value: "var(--target)",
				},
				{
					name: "--open-width",
					$value: "calc(var(--space-8) * 11)",
				},
				{
					name: "--rules-width",
					$value: "45rem",
				},
				{
					name: "--question-width",
					$value: "var(--open-width)",
					$description: "the shared question window at its widest",
				},
				{
					name: "--sheet-max",
					$value: "calc(var(--space-8) * 17)",
				},
				{
					name: "--lead-max",
					$value: "calc(var(--space-8) * 10)",
				},
				{
					name: "--dialog-room",
					$value: "calc(100svh - 2 * (var(--fam-height) + var(--space-4)))",
					$description:
						"a dialog's greatest height: clear of the bar above and below",
				},
			],
		},
	],
};
