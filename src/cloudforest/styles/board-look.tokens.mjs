export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"paper: the service caption, the open question, the sheets; a control on paper stands on its edge block",
				},
				{
					name: "--paper",
					$value: "var(--raised)",
					$type: "color",
				},
				{
					name: "--paper-dark",
					$value: "var(--well)",
					$type: "color",
				},
				{
					name: "--paper-edge",
					$value: "#8a7a55",
					$type: "color",
				},
				{
					name: "--paper-ink",
					$value: "var(--card-ink)",
					$type: "color",
				},
				{
					name: "--paper-muted",
					$value: "var(--card-soft)",
					$type: "color",
				},
				{
					name: "--chosen",
					$value: "var(--paper-ink)",
					$type: "color",
					$description:
						"the ground of every option the setup has chosen, an area and a setting alike, on both steps; it is never the ground of the main action, which alone wears the accent",
				},
				{
					name: "--chosen-ink",
					$value: "var(--paper)",
					$type: "color",
					$description:
						"the ink on a chosen option's ground (--chosen): 14.9:1",
				},
				{
					name: "--last-card-sign-size",
					$value: "1em",
					$description:
						"Set A arrow width relative to the rank at the card corner.",
				},
				{
					name: "--last-card-joker-sign-size",
					$value: "1.3em",
					$description:
						"The four suit signs on a Joker corner share this width.",
				},
				{
					name: "--collect-icon-radius",
					$value: "0.375rem",
					$type: "dimension",
					$description: "Family service icon frame radius on Collect faces.",
				},
				{
					name: "--icon-back",
					$value: "var(--card-backing)",
					$type: "color",
				},
				{
					$comment: "the four suits: a frame and a darker field",
				},
				{
					name: "--what",
					$value: "var(--sign-what)",
					$type: "color",
				},
				{
					name: "--what-field",
					$value: "#22627a",
					$type: "color",
				},
				{
					name: "--when",
					$value: "var(--sign-when)",
					$type: "color",
				},
				{
					name: "--when-field",
					$value: "#9a5c14",
					$type: "color",
				},
				{
					name: "--which",
					$value: "var(--sign-which)",
					$type: "color",
				},
				{
					name: "--which-field",
					$value: "#8e3420",
					$type: "color",
				},
				{
					name: "--how",
					$value: "var(--sign-how)",
					$type: "color",
				},
				{
					name: "--how-field",
					$value: "#216a43",
					$type: "color",
				},
				{
					name: "--suit-ink",
					$value: "#fbf6ea",
					$type: "color",
				},
				{
					$comment:
						"Correct and incorrect answers use the shared verdict colours. An unanswered card has its own state.",
				},
				{
					name: "--ok",
					$value: "var(--verdict-right)",
				},
				{
					name: "--no",
					$value: "var(--verdict-wrong)",
				},
				{
					name: "--late",
					$value: "var(--bark)",
				},
				{
					$comment: "fireflies and the lantern",
				},
				{
					name: "--firefly-on",
					$value: "#e6f08a",
					$type: "color",
				},
				{
					name: "--firefly-off",
					$value: "#2c4636",
					$type: "color",
				},
				{
					name: "--glass",
					$value: "#1d3b2b",
					$type: "color",
				},
				{
					name: "--lamp",
					$value: "#241a10",
					$type: "color",
				},
				{
					$comment:
						"the lantern's light, flat, of the fireflies' own cream: one ellipse on the stump, the lantern's glow and the pool under the hand in turn alike, at one share of the cream",
				},
				{
					name: "--ray",
					$value: "var(--firefly-on)",
				},
				{
					name: "--pool-alpha-2",
					$value: ".36",
					$type: "number",
					$description:
						"the share of the fireflies' cream that every light on the bark takes: the lantern's glow and the pool under the open hand",
				},
				{
					name: "--breathe-grow",
					$value: "1.06",
					$type: "number",
					$description:
						"How much larger the lantern's glow grows as it breathes.",
				},
				{
					name: "--glass-out",
					$value: "#13261c",
					$type: "color",
					$description: "the glass of a lantern put out",
				},
				{
					$comment:
						"flat shadows of the scene's things: on the stump's wood, and on the night",
				},
				{
					name: "--shade-wood",
					$value: "var(--wood-shadow)",
				},
				{
					name: "--shade-night",
					$value: "var(--night-deep)",
				},
				{
					name: "--critter-shade",
					$value: "var(--shade-wood)",
				},
				{
					$comment: "the creatures of the corners",
				},
				{
					name: "--owl",
					$value: "#c99a35",
					$type: "color",
				},
				{
					name: "--owl-belly",
					$value: "#efbf55",
					$type: "color",
				},
				{
					name: "--eye",
					$value: "#f3ead2",
					$type: "color",
				},
				{
					name: "--pupil",
					$value: "#18203a",
					$type: "color",
				},
				{
					name: "--hedgehog",
					$value: "#8a5a33",
					$type: "color",
				},
				{
					name: "--hedgehog-face",
					$value: "#e3c79a",
					$type: "color",
				},
				{
					name: "--cap",
					$value: "#b8492f",
					$type: "color",
				},
				{
					name: "--cap-2",
					$value: "#efbf55",
					$type: "color",
				},
				{
					name: "--stem",
					$value: "#f3ead2",
					$type: "color",
				},
				{
					$comment:
						"a control on the night (the quiet button there, the foot's too): a green face on a darker green block; lifted, a\n     lighter green (2.17:1 off its block, 3.27:1 off the night; the words on it 4.71:1)",
				},
				{
					name: "--tool",
					$value: "var(--green-dark)",
				},
				{
					name: "--tool-edge",
					$value: "var(--cloud)",
				},
				{
					name: "--waiting-brightness",
					$value: "0.8",
					$type: "number",
					$description:
						"the light a waiting seat's hand and earned cards keep: muted by darkening a little, so the stump's art never shows through a card and the cards' colours stay legible",
				},
				{
					name: "--waiting-portrait-opacity",
					$value: "0.7",
					$type: "number",
					$description:
						"the share of its colour a waiting seat's portrait keeps: muted, never so far that the seat reads as disabled",
				},
				{
					$comment:
						"the family's bar dresses itself from data-product (the shared bar.css)",
				},
				{
					$comment:
						"type: Fraunces for the forest's signs, ranks, names and questions; Atkinson Hyperlegible for reading at arm's length",
				},
				{
					name: "--display",
					$value: '"Fraunces", Georgia, "Times New Roman", serif',
					$type: "fontFamily",
				},
				{
					name: "--text",
					$value: '"Atkinson Hyperlegible", system-ui, sans-serif',
					$type: "fontFamily",
				},
				{
					name: "--name-width",
					$value: "13ch",
					$type: "dimension",
					$description: "a player's name: two lines of at most 13 characters",
				},
				{
					$comment:
						"lines: a hairline exists only to hide text for readers' tools; focus is a ring of one space step",
				},
				{
					name: "--focus-width",
					$value: "var(--space-1)",
				},
				{
					name: "--focus-off",
					$value: "var(--space-1)",
				},
				{
					name: "--seal",
					$value: "var(--space-6)",
					$description:
						"the seal of a card with an effect, one size on every card",
				},
				{
					name: "--place-diameter",
					$value: "var(--space-5)",
					$description: "the place's medal on a portrait",
				},
				{
					$comment:
						"flat shadows and the press: a block set off down and right by one step",
				},
				{
					name: "--drop-offset",
					$value: "var(--space-2)",
				},
				{
					name: "--drop-offset-big",
					$value: "var(--space-3)",
				},
				{
					name: "--sheet-corner",
					$value: "var(--radius-3) var(--radius-3) 0 var(--radius-3)",
					$description:
						"a window and a game's card are cut from paper: one corner left square",
				},
				{
					name: "--chip-radius",
					$value: "var(--radius-2)",
					$description:
						"a pressed chip takes the button's corner, never a pill",
				},
				{
					name: "--edge-play",
					$value: "var(--space-1)",
				},
				{
					name: "--radius-mark",
					$value: "calc(var(--radius-1) / 2)",
				},
				{
					$comment: "small marks",
				},
				{
					name: "--game-icon",
					$value: "calc(var(--space-4) + var(--space-1))",
				},
				{
					name: "--icon-large",
					$value: "var(--space-5)",
				},
				{
					name: "--icon-extra-large",
					$value: "var(--space-6)",
				},
				{
					name: "--chip-height",
					$value: "var(--space-6)",
				},
				{
					name: "--mini-width",
					$value: "var(--space-3)",
				},
				{
					name: "--mini-height",
					$value: "var(--space-4)",
				},
			],
		},
	],
};
