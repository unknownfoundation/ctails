export default {
	items: [
		{ $comment: "Sizes the board's own parts take" },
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
					name: "--sign-em",
					$value: "1em",
					$type: "dimension",
					$description: "a sign as tall as its words",
				},
				{
					name: "--collect-fan-share",
					$value: "25vw",
					$type: "dimension",
					$description: "the share of the window Collect' own fan takes",
				},
			],
		},
		{
			selector:
				":root:is([data-screen-class=small-desktop],[data-screen-class=desktop]) :is(.question-window,.name-suit)",
			tokens: [
				{
					name: "--wood-shadow",
					$value: "#0d0704",
					$type: "color",
					$description:
						"A window crossing the desktop stump needs a dark cast against the bark and the shaded hands.",
				},
				{
					name: "--window-shadow-on-wood",
					$value: "var(--sheet-shadow-offset) var(--wood-shadow)",
				},
			],
		},
	],
};
