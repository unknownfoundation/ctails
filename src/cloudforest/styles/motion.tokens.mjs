export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"small moves: a nudge of refusal, a drift of a firefly, a hop, a rise, the tilt of things",
				},
				{
					name: "--drift",
					$value: "calc(var(--space-1) / 2)",
				},
				{
					name: "--hop",
					$value: "var(--space-1)",
				},
				{
					name: "--rise",
					$value: "var(--space-2)",
				},
				{
					name: "--lay-rise",
					$value: "calc(var(--space-2) * -1)",
				},
				{
					name: "--stamp-tilt",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--deal-tilt",
					$value: "-18deg",
					$type: "dimension",
				},
				{
					name: "--lay-tilt",
					$value: "-10deg",
					$type: "dimension",
				},
				{
					name: "--open-tilt",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--settle-tilt",
					$value: "5deg",
					$type: "dimension",
				},
				{
					name: "--tilt-under",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--tilt-top",
					$value: "-2deg",
					$type: "dimension",
				},
				{
					name: "--tilt-on",
					$value: "4deg",
					$type: "dimension",
					$description: "the pile: cards lie as they fell",
				},
				{
					name: "--underline-offset",
					$value: ".2em",
					$type: "dimension",
				},
				{
					name: "--track",
					$value: ".04em",
					$type: "dimension",
					$description: "an underline's gap; the stamp's letter spacing",
				},
				{
					$comment:
						"motion: the closed list, each bound to a move of the game or a thing of the board.\n     Two tempos: the interface answers fast (duration-1 to duration-3); the world moves slowly enough to be watched (duration-4 to duration-7).",
				},
				{
					name: "--height-lying",
					$value: "0",
					$description: "height of a lying card above the table",
				},
				{
					name: "--shadow-lying",
					$value:
						"calc((4 + .3 * var(--height-lying)) * 1px) calc((4 + .3 * var(--height-lying)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--height-lying)))",
					$description: "the single cast of a lying card on the table",
				},
				{
					name: "--height-risen",
					$value: "10",
					$description: "height of a risen card above the table",
				},
				{
					name: "--shadow-risen",
					$value:
						"calc((4 + .3 * var(--height-risen)) * 1px) calc((4 + .3 * var(--height-risen)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--height-risen)))",
					$description: "the single cast of a risen card on the table",
				},
				{
					name: "--height-flight",
					$value: "40",
					$description: "height of a flight card above the table",
				},
				{
					name: "--shadow-flight",
					$value:
						"calc((4 + .3 * var(--height-flight)) * 1px) calc((4 + .3 * var(--height-flight)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--height-flight)))",
					$description: "the single cast of a flight card on the table",
				},
				{
					name: "--card-rim",
					$value: "5cqw",
					$description: "width of the band around the card field",
				},
				{
					name: "--card-field-radius",
					$value: "6cqw",
					$description: "corner radius inside the face and back",
				},
				{
					name: "--card-index-gap",
					$value: "3px",
					$description:
						"space from the inside of the rim to the rank, suit and Collect icon",
				},
				{
					name: "--card-index-inset",
					$value: "calc(var(--card-rim) + var(--card-index-gap))",
					$description:
						"inset of a corner mark or Collect icon from the card edge",
				},
				{
					name: "--card-rank-measure",
					$value: "1.65em",
					$description:
						"Width reserved for a two-character rank when fitting its corner to an overlapped hand.",
				},
				{
					name: "--card-caption-gap",
					$value: "3cqw",
					$description: "space between the card field and caption",
				},
				{
					name: "--card-caption-clearance",
					$value: "8px",
					$description:
						"clear space from a caption to the next card in an overlapping hand",
				},
				{
					name: "--card-pattern-angle",
					$value: "135deg",
					$description: "angle of bands on the special card rim",
				},
				{
					name: "--card-collect-icon",
					$value: "25cqw",
					$description:
						"size of a framed service icon on a Collect card; it stays inside the corner step a hand leaves open",
				},
				{
					name: "--seat-service-icon",
					$value: "var(--bar-icon)",
					$description:
						"size of the original service artwork in a seat’s earned list",
				},
				{
					name: "--seat-service-bar",
					$value: "var(--bar-mark)",
					$description: "height of the bar under a collected service icon",
				},
				{
					name: "--seat-service-bar-inset",
					$value: "2px",
					$description: "equal inset on each side of a collected service bar",
				},
				{
					name: "--seat-service-bar-gap",
					$value: "var(--bar-mark-gap)",
					$description: "gap between a collected service icon and its bar",
				},
				{
					name: "--dur-press",
					$value: "var(--duration-1)",
				},
				{
					name: "--dur-lift",
					$value: "var(--duration-2)",
				},
				{
					name: "--dur-arrive",
					$value: "var(--duration-3)",
				},
				{
					name: "--dur-fan",
					$value: "var(--duration-4)",
				},
				{
					name: "--dur-open",
					$value: "var(--duration-4)",
				},
				{
					name: "--dur-verdict",
					$value: "var(--duration-4)",
				},
				{
					name: "--dur-critter",
					$value: "var(--duration-4)",
				},
				{
					name: "--dur-curl",
					$value: "var(--duration-7)",
				},
				{
					name: "--dur-lay",
					$value: "var(--duration-5)",
				},
				{
					name: "--dur-turn",
					$value: "var(--duration-5)",
				},
				{
					name: "--dur-pulse",
					$value: "var(--duration-5)",
				},
				{
					name: "--dur-light",
					$value: "var(--duration-6)",
				},
				{
					name: "--dur-breathe",
					$value: "calc(var(--duration-7) * 2)",
					$description:
						"a slow breath of the lantern's light: the one way back and the other each take this long",
				},
				{
					name: "--dur-card-move",
					$value: "var(--duration-5)",
				},
				{
					name: "--dur-board-card",
					$value: "var(--duration-4)",
				},
				{
					name: "--dur-deal",
					$value: "var(--duration-7)",
					$description: "one card from the deck; the whole deal, card by card",
				},
				{
					name: "--dur-deal-step",
					$value: "var(--duration-2)",
					$description:
						"the longest wait between two cards leaving the deck, so a draw of two keeps the deal's rhythm instead of stretching over the whole deal",
				},
				{
					name: "--dur-fly-unlit",
					$value: "var(--duration-6)",
				},
				{
					name: "--dur-fly-lit",
					$value: "var(--duration-7)",
					$description:
						"the slower drift of the fireflies while the lantern is lit",
				},
				{
					name: "--hold-short",
					$value: "var(--duration-4)",
				},
				{
					name: "--hold-long",
					$value: "var(--duration-6)",
					$description: 'waits between the steps of the played move; "Back"',
				},
				{
					$comment:
						"the game's entrance in two beats: the firs part (duration-7); at the start the dark holds, the lantern lights,\n     its light widens over the stump while the dark lifts (duration-6), the creatures' eyes open (duration-4), then the deal",
				},
				{
					name: "--grow-one",
					$value: "var(--duration-6)",
				},
				{
					name: "--grow-step",
					$value: "0.08s",
					$description:
						"Delay per group of trees in the Choose a game entrance.",
				},
				{
					name: "--dur-grow",
					$value: "calc(var(--grow-one) + var(--grow-step) * 5)",
					$description: "the firs' growth: 1.8 s, the world's entrance",
				},
				{
					name: "--lit-at",
					$value: "var(--duration-2)",
				},
				{
					name: "--dur-lit",
					$value: "var(--duration-6)",
				},
				{
					name: "--arc-lift",
					$value: "calc(var(--space-8) * -2)",
					$description: "the height of a played card's arc",
				},
				{
					$comment:
						"a round begins: its number arrives (duration-4), holds about a second, and travels to the round's line (duration-5)",
				},
				{
					name: "--dur-round-in",
					$value: "var(--duration-4)",
				},
				{
					name: "--round-hold",
					$value: "var(--duration-5)",
				},
				{
					name: "--dur-round-go",
					$value: "var(--duration-5)",
				},
				{
					name: "--second",
					$value: "1s",
					$type: "duration",
					$description:
						"the answer's clock counts in seconds (a reading, not a motion)",
				},
				{
					$comment:
						"joy and shame: a beat after the stamp lands (the stamp's duration-4, then duration-2), the question card's portrait hops\n     (duration-4) with three fireflies flying off it (duration-5), or sinks behind its line (duration-5) and stays sunk while the verdict\n     stands",
				},
			],
		},
	],
};
