export default {
	$description:
		"The family's shared parts, drawn once. It comes after the faces and the scale's and the palettes'\n   tokens. Every length, radius, size and duration names a step of the scale; every colour is a role of the\n   palettes, read through the layer a part sits on (the --l-* names below). Motion is transform and opacity\n   only. Part one: the parts (carried into the products).\n   Part two, at the end: the design system's sheet itself, not for the products.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "Spacing between elements with a recurring relationship",
				},
				{
					name: "--heading-gap",
					$value: "var(--s-2)",
				},
				{
					name: "--list-gap",
					$value: "var(--s-2)",
				},
				{
					name: "--control-gap",
					$value: "var(--s-3)",
				},
				{
					name: "--panel-padding",
					$value: "var(--s-4)",
				},
				{
					name: "--window-row-gap",
					$value: "var(--s-4)",
				},
				{
					$comment: "The bar stays above the page within the document layer",
				},
				{
					name: "--layer-bar",
					$value: "50",
					$type: "number",
					$description: "Product bar",
				},
				{
					name: "--sheet-corner",
					$value: "var(--r-3)",
					$description:
						"The corner of every window; a product may give its windows their own shape",
				},
				{
					name: "--sheet-shadow-offset",
					$value: "var(--s-3) var(--s-3) 0 0",
				},
				{
					name: "--sheet-shadow",
					$value: "var(--sheet-shadow-offset) var(--shadow)",
				},
				{
					name: "--action-compact-type",
					$value: "0.875rem",
					$type: "dimension",
					$description:
						"Label size for three actions sharing a phone window foot.",
				},
				{
					name: "--target-large",
					$value: "calc(var(--target) + var(--s-2))",
					$description:
						"The height of a window's main action, a step above an option",
				},
				{
					name: "--compact-sheet-width",
					$value: "calc(var(--s-8) * 7)",
					$description: "Width cap of the confirmation shell",
				},
				{
					name: "--line",
					$value: "0.1875rem",
					$type: "dimension",
					$description:
						"3 px: a stripe, a ring, a field's underline (a weight, not a step)",
				},
				{
					name: "--surface-hair",
					$value: "1px",
					$type: "dimension",
					$description:
						"a hairline: the bar's rule under it, and the clip of a visually hidden word",
				},
				{
					name: "--underline",
					$value: "2px",
					$type: "dimension",
					$description: "a link's underline at rest (--line under a pointer)",
				},
				{
					name: "--text-away",
					$value: "-200vw",
					$type: "dimension",
					$description:
						"a text-indent that moves a word's letters out of its box; the word stays for a screen reader and a copy",
				},
				{
					name: "--icon-drop-out",
					$value: "-0.15em",
					$type: "dimension",
					$description:
						"the new-tab mark after a link's words sits a little under their middle",
				},
				{
					name: "--name-track",
					$value: "-0.01em",
					$type: "dimension",
					$description: "the masthead's name, set a hair tighter",
				},
				{
					name: "--quarter-turn",
					$value: "90deg",
					$type: "angle",
					$description:
						"a row's plus: its second stroke stands across the first",
				},
				{
					name: "--tick-turn",
					$value: "45deg",
					$type: "angle",
					$description:
						"the tick of a check box mark: an L drawn by two edges, turned to lean as a tick",
				},
				{
					name: "--wordmark-narrow-base",
					$value: "0.875rem",
					$type: "dimension",
					$description:
						"14 px: a product's one word in the bar on a phone, so the longest stands inside its plate (a drawn word-mark, not text)",
				},
				{
					name: "--control-press-depth",
					$value: "var(--s-1)",
					$description: "the block under a control: how far a press goes",
				},
				{
					name: "--control-hover-lift",
					$value: "calc(var(--control-press-depth) * -1)",
					$description:
						"a hover lifts the face a whole press: its block shows twice as deep",
				},
				{
					name: "--icon-drop",
					$value: "-0.125em",
					$type: "dimension",
					$description: "a link's mark sits on the text's baseline",
				},
				{
					name: "--tag-track",
					$value: "0.06em",
					$type: "dimension",
					$description: "the sample mark's small capitals, opened a little",
				},
				{
					name: "--ghost-o",
					$value: "0.3",
					$type: "number",
					$description:
						"the still form of a world's motion: where the thing starts, faint",
				},
				{
					name: "--ring-gap",
					$value: "calc(var(--s-1) / 2)",
				},
				{
					name: "--choice-h",
					$value: "calc(var(--target) + var(--s-3))",
					$description:
						"56 px: a choice; holds a name of two lines, so no state grows it",
				},
				{
					name: "--service-icon-base",
					$value: "var(--s-6)",
					$description: "AWS's icon, 32 px, on its backing",
				},
				{
					name: "--icon-s",
					$value: "var(--s-5)",
					$description: "24 px, inside a chip or a row",
				},
				{
					name: "--verdict-mark-base",
					$value: "var(--s-5)",
					$description: "a tick or a cross, 24 px",
				},
				{
					name: "--sign",
					$value: "var(--s-4)",
					$description: "one of the four shapes beside its words",
				},
				{
					name: "--portrait-size",
					$value: "var(--s-8)",
					$description: "a player's medallion, 64 px",
				},
				{
					name: "--name-w",
					$value: "13ch",
					$type: "dimension",
					$description: "a player's name: two lines of at most 13 characters",
				},
				{
					name: "--stamp-tilt",
					$value: "-4deg",
					$type: "dimension",
				},
				{
					name: "--turn",
					$value: "180deg",
					$type: "dimension",
				},
				{
					name: "--turn-near",
					$value: "160deg",
					$type: "dimension",
					$description:
						"the fault of the world: a turn that starts nearly done",
				},
				{
					name: "--night-to",
					$value: "0.8",
					$type: "number",
					$description:
						"how dark the scene gets when night falls on the sheet's stage",
				},
				{
					name: "--pulse",
					$value: "var(--d-6)",
					$description: "the slow pulse of the last ten seconds, once in 1.4 s",
				},
				{
					name: "--pulse-to",
					$value: "1.25",
					$type: "number",
				},
				{
					name: "--bar-h",
					$value: "var(--s-3)",
				},
				{
					name: "--bar-h-late",
					$value: "var(--s-4)",
				},
				{
					$comment:
						"Names still read by product styles while those consumers adopt the family roles",
				},
				{
					name: "--hair",
					$value: "var(--surface-hair)",
				},
				{
					name: "--press",
					$value: "var(--control-press-depth)",
				},
				{
					name: "--lift",
					$value: "var(--control-hover-lift)",
				},
				{
					name: "--icon",
					$value: "var(--service-icon-base)",
				},
				{
					name: "--mark",
					$value: "var(--verdict-mark-base)",
				},
				{
					name: "--notice-width",
					$value: "24rem",
				},
				{
					name: "--notice-inset",
					$value: "var(--s-5)",
				},
				{
					name: "--notice-inset-phone",
					$value: "var(--s-2)",
				},
				{
					name: "--notice-padding",
					$value: "var(--panel-padding)",
				},
				{
					name: "--notice-gap",
					$value: "var(--control-gap)",
				},
				{
					name: "--notice-corner",
					$value: "var(--r-2)",
				},
				{
					name: "--notice-offset",
					$value: "var(--s-2)",
				},
				{
					name: "--notice-edge-info",
					$value: "var(--surface-hair)",
				},
				{
					name: "--notice-edge-error",
					$value: "var(--line)",
				},
				{
					name: "--notice-close",
					$value: "var(--target)",
				},
				{
					name: "--notice-close-mark",
					$value: "var(--s-4)",
				},
				{
					name: "--notice-close-pull",
					$value:
						"calc((var(--t-1) * var(--lh-text) - var(--notice-close)) / 2)",
				},
				{
					name: "--notice-cross-line",
					$value: "2.5",
				},
				{
					name: "--notice-rise",
					$value: "var(--s-5)",
				},
				{
					name: "--notice-enter",
					$value: "var(--d-3)",
				},
				{
					name: "--notice-leave",
					$value: "var(--d-2)",
				},
				{
					name: "--notice-room",
					$value: "0px",
				},
			],
		},
		{
			selector: "[data-product]",
			tokens: [
				{
					$comment:
						"Type roles combine each palette\u2019s faces and weights with the scale",
				},
				{
					name: "--type-title",
					$value: "var(--w-head) var(--t-4)/var(--lh-tight) var(--face-head)",
				},
				{
					name: "--type-section",
					$value: "var(--w-head) var(--t-3)/var(--lh-tight) var(--face-head)",
				},
				{
					name: "--type-secondary",
					$value: "var(--text-w) var(--t-1)/var(--lh-wrap) var(--face-text)",
				},
				{
					name: "--sheet-veil",
					$value: "var(--dim)",
					$description: "The shared sheet backdrop and veil over the page",
				},
			],
		},
	],
};
