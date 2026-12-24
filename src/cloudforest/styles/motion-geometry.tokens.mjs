export default {
	items: [
		{
			$comment:
				"The motions' geometry: the turns, tilts and travels the keyframes move by, in the drawings' own units where a drawing moves",
		},
		{
			selector: ":root",
			tokens: [
				{
					name: "--turn-half",
					$value: "var(--turn)",
					$type: "dimension",
					$description:
						"a half turn: a card's turn to its back, the star's twinkle",
				},
				{
					name: "--turn-whole",
					$value: "calc(var(--turn) * 2)",
					$type: "dimension",
				},
				{
					name: "--owl-tilt-back",
					$value: "-9deg",
					$type: "dimension",
					$description:
						"the owl's head turns 9° back, then 7° forward past rest, a look round small enough that the head stays on its body.",
				},
				{ name: "--owl-tilt-fore", $value: "7deg", $type: "dimension" },
				{
					name: "--curl-head-x",
					$value: "-16px",
					$type: "dimension",
					$description:
						"the head tucks toward the ball's middle, the ball rocks a little each side of rest, and its shade shifts with it.",
				},
				{ name: "--curl-head-y", $value: "4px", $type: "dimension" },
				{
					name: "--curl-roll-x",
					$value: "-3px",
					$type: "dimension",
					$description: "the ball's one rock, and back past rest",
				},
				{ name: "--curl-roll", $value: "-6deg", $type: "dimension" },
				{ name: "--curl-back-x", $value: "2px", $type: "dimension" },
				{ name: "--curl-back", $value: "4deg", $type: "dimension" },
				{
					name: "--curl-ground-x",
					$value: "-10px",
					$type: "dimension",
					$description: "the ground's shade under the ball",
				},
				{
					name: "--curl-origin",
					$value: "46px 53px",
					$type: "dimension",
					$description: "the ball's middle in the hedgehog's drawing",
				},
				{
					name: "--fan-tilt-left",
					$value: "-6deg",
					$type: "dimension",
					$description:
						"a set's outer cards fan ±6° so the three faces separate.",
				},
				{ name: "--fan-tilt-right", $value: "6deg", $type: "dimension" },
			],
		},
	],
};
