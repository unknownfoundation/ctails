export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"\"Set the table\", one width for both pages; a game's mark on its card and in the dialog's head",
				},
				{
					$comment: "the dialog's maximum height keeps room around the setup",
				},
				{
					name: "--set-width",
					$value: "calc(var(--space-8) * 12)",
				},
				{
					name: "--set-height",
					$value: "calc(var(--space-8) * 11)",
				},
				{
					name: "--catalogue-game-mark",
					$value: "var(--space-8)",
				},
				{
					name: "--setup-portrait-size",
					$value: "calc(var(--space-7) + var(--space-2))",
					$description: "Width and height of a portrait choice in setup.",
				},
				{
					name: "--setup-game-mark",
					$value: "var(--space-7)",
				},
				{
					name: "--card-max",
					$value: "calc(var(--space-8) * 3 + var(--space-7))",
					$description:
						"a game's card, at most (240): four to a row, the rows centred",
				},
				{
					name: "--band-height",
					$value: "calc(var(--space-8) * 2 + var(--space-3))",
					$description:
						"a phone's band of the forest (140, as Cloud Balloon's sky)",
				},
				{
					name: "--forest-row-height",
					$value: "calc(var(--space-8) + var(--space-7))",
					$description: "the row of dim firs below the catalogue cards",
				},
				{
					name: "--stump-top",
					$value: "var(--head-height)",
					$description:
						"where the stump begins: under the head, so the head's controls stand on the night with their edge; a desktop sets it to the table's top",
				},
				{
					name: "--stump-width",
					$value: "250%",
					$type: "dimension",
				},
				{
					name: "--stump-x",
					$value: "-75%",
					$type: "dimension",
				},
				{
					name: "--ring-flatten",
					$value: ".675",
					$type: "number",
					$description:
						"how flat the stump's rings are in its drawing (a ring 352 high by 522 wide): The other games' spotlight follows this ratio after features/table/managers/seats.mjs accounts for the drawn stump's stretch",
				},
				{
					name: "--radius-ellipse",
					$value: "50%",
					$type: "dimension",
					$description:
						"An ellipse keeps its shape at any width-to-height ratio.",
				},
				{
					name: "--raise",
					$value: "var(--space-3)",
					$description:
						"how far the card of the open hand under the pointer or with the focus lifts above its row, and the room a row keeps above its cards for it",
				},
				{
					name: "--ring-width",
					$value: "calc(var(--space-8) * 4)",
					$description: "the setup's stump, seen from above",
				},
				{
					name: "--critter-room",
					$value: "calc(var(--critter-width) + var(--space-2))",
					$description:
						"a phone keeps a column beside the deck and the lantern for each creature",
				},
				{
					name: "--grove-shift",
					$value: "0px",
					$type: "dimension",
					$description:
						"the left grove stepped aside where the own plate stands",
				},
				{
					name: "--face-width",
					$value: "calc(var(--space-8) + var(--space-5))",
					$description: "a face on the deck's sheet, at least",
				},
			],
		},
	],
};
