export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--masthead-basis",
					$value: "22rem",
					$type: "dimension",
					$description: "the large masthead's share of the way in's head",
				},
				{
					name: "--masthead-star",
					$value: ".32em",
					$type: "dimension",
					$description: "the masthead's small star, and its gap",
				},
				{ name: "--masthead-star-gap", $value: ".06em", $type: "dimension" },
				{
					name: "--picture-width-wide",
					$value: "6rem",
					$type: "dimension",
					$description:
						"a way of answering's picture, from 40rem and on a phone",
				},
				{ name: "--picture-width-phone", $value: "4rem", $type: "dimension" },
				{
					$comment:
						"\"Set the table\", one width for both pages; a game's mark on its card and in the dialog's head",
				},
				{
					name: "--set-width",
					$value: "calc(var(--space-8) * 12)",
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
					name: "--ring-width",
					$value: "calc(var(--space-8) * 4)",
					$description: "the setup's stump, seen from above",
				},
			],
		},
	],
};
