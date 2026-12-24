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
					$description:
						"a firefly drifts half the smallest space, a stir rather than a move.",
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
					$description:
						"A laid card lifts by the same small space as a raised card just before it settles.",
				},
				{
					name: "--stamp-tilt",
					$value: "-6deg",
					$type: "dimension",
					$description:
						"The verdict stamp lands 6° askew, like a stamp pressed by hand.",
				},
				{
					name: "--deal-tilt",
					$value: "-18deg",
					$type: "dimension",
					$description:
						"A dealt card leaves the deck turned 18°, a flick, and straightens as it lands.",
				},
				{
					name: "--lay-tilt",
					$value: "-10deg",
					$type: "dimension",
					$description:
						"A played card is tossed turned −10° and swings to +5° at the top of its arc before it lands square.",
				},
				{
					name: "--open-tilt",
					$value: "-6deg",
					$type: "dimension",
					$description:
						"The question opens from the pile turned 6° and straightens as it fades in.",
				},
				{
					name: "--settle-tilt",
					$value: "5deg",
					$type: "dimension",
					$description:
						"The played card swings to +5° at the top of its arc before it lands square.",
				},
				{
					name: "--tilt-under",
					$value: "-6deg",
					$type: "dimension",
					$description:
						"Cards under the pile's top lie 6° off, so the pile reads as cards that fell.",
				},
				{
					name: "--underline-offset",
					$value: ".2em",
					$type: "dimension",
					$description:
						"the underline sits 0.2 em below the baseline, clear of descenders.",
				},
				{
					name: "--track",
					$value: ".04em",
					$type: "dimension",
					$description:
						"the stamp's letters open by 0.04 em so its capitals read as a stamp.",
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
					$comment:
						"A card's shadow falls 4 px plus 0.3 px per unit of height and fades from 0.32 by 0.003 per unit, so a higher card casts a longer, lighter shadow.",
				},
				{ name: "--shadow-base-offset", $value: "4" },
				{ name: "--shadow-offset-per-height", $value: ".3" },
				{ name: "--shadow-base-opacity", $value: ".32" },
				{ name: "--shadow-opacity-per-height", $value: ".003" },
				{
					name: "--shadow-lying",
					$value:
						"calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-lying)) * 1px) calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-lying)) * 1px) 0 rgb(0 0 0 / calc(var(--shadow-base-opacity) - var(--shadow-opacity-per-height) * var(--height-lying)))",
					$description: "the single cast of a lying card on the table",
				},
				{
					name: "--height-risen",
					$value: "10",
					$description:
						"A risen card stands 10 above the table and a flying one 40, so their shadows (4 + 0.3 × height px, fading with height) show how high each is.",
				},
				{
					name: "--shadow-risen",
					$value:
						"calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-risen)) * 1px) calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-risen)) * 1px) 0 rgb(0 0 0 / calc(var(--shadow-base-opacity) - var(--shadow-opacity-per-height) * var(--height-risen)))",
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
						"calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-flight)) * 1px) calc((var(--shadow-base-offset) + var(--shadow-offset-per-height) * var(--height-flight)) * 1px) 0 rgb(0 0 0 / calc(var(--shadow-base-opacity) - var(--shadow-opacity-per-height) * var(--height-flight)))",
					$description: "the single cast of a flight card on the table",
				},
				{
					name: "--card-rim",
					$value: "5cqw",
					$description:
						"Rim, inner corner and caption gap are shares of the card width (5%, 6%, 3%), so the card keeps its proportions at every size.",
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
						"A fixed 3 px inside the rim, so the rank, suit and Collect icon never touch the rim even on the smallest card.",
				},
				{
					name: "--card-index-inset",
					$value: "calc(var(--card-rim) + var(--card-index-gap))",
					$description:
						"inset of a corner mark or Collect icon from the card edge",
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
					$description:
						"The special rim's bands run on the diagonal (135°), the classic stripe that marks a special card.",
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
					$description:
						"A 2 px inset each side keeps the collected bar inside its icon's width, so bar and icon read as one mark.",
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
					$comment:
						"the game's entrance in two beats: the firs part (duration-7); at the start the dark holds, the lantern lights,\n     its light widens over the stump while the dark lifts (duration-6), the critters' eyes open (duration-4), then the deal",
				},
				{
					name: "--grow-one",
					$value: "var(--duration-6)",
				},
				{
					name: "--grow-step",
					$value: "0.08s",
					$description:
						"80 ms between the tree groups makes the firs grow as one wave rather than all at once.",
				},
				{
					name: "--dur-grow",
					$value: "calc(var(--grow-one) + var(--grow-step) * 5)",
					$description: "The firs grow across five successive group delays.",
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
					$description:
						"A played card arcs two large spaces up, making its toss visible.",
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
