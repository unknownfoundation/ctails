export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--raise",
					$value: "var(--space-3)",
					$description:
						"how far the card of the open hand under the pointer or with the focus lifts above its row, and the room a row keeps above its cards for it",
				},
				{
					name: "--stump-top",
					$value: "var(--head-height)",
					$description:
						"where the stump begins: under the head, so the head's controls stand on the night with their edge; a desktop sets it to the table's top",
				},
				{
					name: "--stump-x",
					$value: "-75%",
					$type: "dimension",
				},
				{
					name: "--stump-width",
					$value: "250%",
					$type: "dimension",
				},
				{
					name: "--radius-ellipse",
					$value: "50%",
					$type: "dimension",
					$description:
						"An ellipse keeps its shape at any width-to-height ratio.",
				},
				{
					name: "--grove-shift",
					$value: "0px",
					$type: "dimension",
					$description:
						"the left grove stepped aside where the own plate stands",
				},
				{
					$comment: "the board's things, phone first",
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
					name: "--question-width",
					$value: "var(--open-width)",
					$description: "the shared question window at its widest",
				},
			],
		},
	],
};
