export default {
	items: [
		{ $comment: "Sizes the board's own parts take" },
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
		{
			selector:
				":root:is([data-screen-class=small-desktop],[data-screen-class=desktop]) .question-window",
			tokens: [
				{
					name: "--wood-shadow",
					$value: "#341c10",
					$type: "color",
					$description:
						"The question sheet reaches the darker green beneath the stump as well as the wood.",
				},
			],
		},
	],
};
