export default {
	$description:
		"Cloud Balloon's tokens: the quiz as a climb by aerostat. They follow the family's (the scale, the palettes,\n   the shared components' own), whose parts the page wears dressed by data-product=\"cloudballoon\"; this file holds the\n   colours, the type, the space and the drawing sizes. The world (the sky, its clouds, the sun's motion, the aerostat) stands in\n   flight.tokens.mjs; the sun's ray tokens and drawing centre stand here for the build and styles, the sound lengths in sound.tokens.mjs and quiz motion in timing.tokens.mjs and what holds from a width on in\n   wide-screen.tokens.mjs, all imported after this file. Every colour,\n   length, radius and duration of the site's styles is a token, named from a step of the family's scale or from a\n   role of its palettes. Not tokens: the media queries' widths,\n   keyframe offsets and unitless factors (line heights, scales, ratios).",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "the picture: the sky, its clouds, the aerostat",
				},
				{
					name: "--color-sky-high",
					$value: "#3a93dd",
					$type: "color",
					$description:
						"the high band; the masthead's heavy word, a chosen timer, the bright button's block",
				},
				{
					name: "--color-sky-middle",
					$value: "#63abe6",
					$type: "color",
					$description: "the middle band",
				},
				{
					name: "--color-sky-ground",
					$value: "var(--ground)",
					$description: "the ground of the world, #8cc5f0",
				},
				{
					name: "--color-cloud-front",
					$value: "#ffffff",
					$type: "color",
					$description: "the front layer",
				},
				{
					name: "--color-cloud-middle",
					$value: "#eef5fc",
					$type: "color",
				},
				{
					name: "--color-cloud-back",
					$value: "#dcebf8",
					$type: "color",
					$description: "the back layer",
				},
				{
					name: "--color-shade-front",
					$value: "#d4e6f6",
					$type: "color",
					$description: "each layer's flat shadow, one tone darker",
				},
				{
					name: "--color-shade-middle",
					$value: "#c6ddf2",
					$type: "color",
				},
				{
					name: "--color-shade-back",
					$value: "#bcd8f0",
					$type: "color",
				},
				{
					name: "--color-yellow",
					$value: "var(--right)",
					$description: "the envelope, the sun, #ffc83d",
				},
				{
					name: "--color-yellow-side",
					$value: "#e9a71f",
					$type: "color",
				},
				{
					name: "--color-navy",
					$value: "var(--edge)",
					$description:
						"gores, the flag's pole and cloth: the palette's role edge",
				},
				{
					name: "--color-ink",
					$value: "var(--ink)",
					$description: "#15203a",
				},
				{
					name: "--color-on-ink",
					$value: "#ffffff",
					$type: "color",
					$description:
						"the flag's words; an AWS icon's white tile in a row; a selection on the summit's yellow card",
				},
				{
					name: "--color-tile",
					$value: "#c9d3e2",
					$type: "color",
					$description:
						"the family's grey tile of an area without an icon: the sky's grey; the navy letter on it 10.6:1",
				},
				{
					name: "--color-tile-letter",
					$value: "#15203a",
					$type: "color",
				},
				{
					name: "--color-wicker",
					$value: "#9a6a3c",
					$type: "color",
				},
				{
					name: "--color-wicker-dark",
					$value: "#7a4f2a",
					$type: "color",
				},
				{
					name: "--color-sack",
					$value: "#d9b77e",
					$type: "color",
				},
				{
					name: "--color-sack-dark",
					$value: "#a8844a",
					$type: "color",
				},
				{
					name: "--mask-on",
					$value: "#ffffff",
					$type: "color",
					$description: "mask luminance for the envelope's darker side",
				},
				{
					name: "--mask-off",
					$value: "#000000",
					$type: "color",
				},
				{
					$comment:
						"type: Fredoka asks and names (headings, the question, the verdict), Atkinson Hyperlegible is read",
				},
				{
					name: "--font-size-stem",
					$value: "var(--type-3)",
				},
				{
					name: "--font-size-verdict",
					$value: "var(--type-4)",
				},
				{
					$comment: "space and measure",
				},
				{
					name: "--gutter",
					$value: "var(--space-4)",
				},
				{
					name: "--page",
					$value: "calc(var(--space-8) * 18.75)",
					$description: "75rem",
				},
				{
					name: "--sheet-shadow-offset",
					$value: "var(--notice-offset) var(--notice-offset) 0 0",
				},
				{
					name: "--card-width",
					$value: "calc(var(--space-8) * 10)",
					$description: "40rem",
				},
				{
					name: "--page-edge",
					$value: "var(--gutter)",
				},
				{
					name: "--tile",
					$value: "var(--service-small-frame)",
					$description: "the family small service frame on the quiz well",
				},
				{
					name: "--service-frame-corner",
					$value: "6px",
				},
				{
					$comment: "the main action: its face, words and edge",
				},
				{
					name: "--main-face",
					$value: "var(--here-ink)",
					$description:
						"the window's main action: the warm accent a chosen option writes its figure in, as a face",
				},
				{
					name: "--main-ink",
					$value: "var(--here)",
					$description:
						"the words of the main action: the dark a chosen option takes as its face (12.6:1 on the accent)",
				},
				{
					name: "--main-edge",
					$value: "var(--here)",
					$description: "the block under the main action",
				},
				{
					$comment: "room kept for the question's actions, icons and masthead",
				},
				{
					name: "--question-actions-height",
					$value:
						"calc(var(--target-large) + var(--control-press-depth) + var(--window-row-gap) + var(--line) + var(--space-3))",
					$description:
						"the room that scrolling keeps clear of the sticky action in a question",
				},
				{
					name: "--quiz-icons-width",
					$value: "calc(var(--tile) * 3 + var(--space-1) * 2)",
					$description:
						"space for three complete tiles and the two gaps between them",
				},
				{
					name: "--masthead-rise",
					$value: "var(--space-2)",
					$description: "the masthead's aerostat rises this little, once",
				},
				{
					$comment: "drawing sizes",
				},
				{
					name: "--meter-corner",
					$value: "var(--space-1)",
				},
				{
					name: "--ray-rest",
					$value: "0.6",
					$description: "the rays folded behind the disc",
				},
				{
					name: "--ray-wide",
					$value: "1.3",
					$description: "the end: the rays open wide",
				},
				{
					name: "--ray-round",
					$value: "var(--space-2)",
					$description:
						"a ray's tip rounded by its own colour, 8 units of the sun's 200",
				},
				{
					name: "--ray-turn",
					$value: "30deg",
					$description: "a right answer: the rays turn one ray interval",
				},
				{
					name: "--sun-centre",
					$value: "100px",
					$description: "the sun's centre in its own drawing",
				},
			],
		},
	],
};
