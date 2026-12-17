export default {
	$description:
		"Cloud Sunset: the horizon kept, the list raised off its ground. One theme: dusk.\n   Bundled after the shared tokens (src/shared/tokens/scale.tokens.mjs): space (--s-*), type (--t-*, --lh-*), radius (--r-*), the target and motion\n   (--d-*, --e-*) are the family's steps; this block adds no step of its own, only names from them, the palette and\n   the drawing's own geometry. The rules below read tokens only (bare 0, percentages of a box and unitless factors\n   excepted). The manner is the family's (docs/family/manner.md): flat fills, five forms, depth by overlap, a flat shadow\n   down-right, round by default, one joke. A gradient here is only ever hard stops: flat bands.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--q-register-compact",
					$value: "(max-width: 39.99rem)",
					$description:
						"Width limit for the register and sky on the smallest screens.",
				},
				{
					name: "--q-register-wide",
					$value: "(min-width: 64rem)",
					$description: "Width where the date slider moves before its plate.",
				},
				{
					$comment: "the palette: docs/family/manner.md, Cloud Sunset",
				},
				{
					name: "--dusk",
					$value: "#2b2140",
					$type: "color",
				},
				{
					name: "--band",
					$value: "#4a3a78",
					$type: "color",
				},
				{
					name: "--violet",
					$value: "#7d64c9",
					$type: "color",
				},
				{
					name: "--coral",
					$value: "#f27a5d",
					$type: "color",
				},
				{
					name: "--rose",
					$value: "#f4a6b1",
					$type: "color",
				},
				{
					name: "--cloud",
					$value: "#3d2f63",
					$type: "color",
					$description: "the postcard's cloud",
				},
				{
					$comment: "tones of the same, for text and sides",
				},
				{
					name: "--ink-dark",
					$value: "var(--ground)",
				},
				{
					name: "--coral-text",
					$value: "#ff9f86",
					$type: "color",
					$description: "coral lifted for text on the rows",
				},
				{
					name: "--violet-light",
					$value: "#c3b4f2",
					$type: "color",
				},
				{
					name: "--lavender",
					$value: "#9b86df",
					$type: "color",
				},
				{
					name: "--night-1",
					$value: "#120e1f",
					$type: "color",
				},
				{
					name: "--night-2",
					$value: "#1a142c",
					$type: "color",
				},
				{
					name: "--night-3",
					$value: "#241b3b",
					$type: "color",
				},
				{
					name: "--night-4",
					$value: "#2e2349",
					$type: "color",
				},
				{
					$comment:
						"surfaces, each measured against what it lies on: the scroll thumb on its track 7.98:1, the plated link's edge 3.25:1, the gone tile's edge 10.51:1, a passed tile's words at least 5.22:1",
				},
				{
					name: "--row",
					$value: "var(--surface)",
					$description:
						"a row, a sheet, a block on the ground: 1.85:1 on --ground, 1.63:1 on --dusk",
				},
				{
					name: "--row-gone",
					$value: "#33284f",
					$type: "color",
					$description:
						"a row on the night of what is gone: 1.40:1 on --night-1",
				},
				{
					name: "--inset",
					$value: "var(--dusk)",
					$description:
						"cut into a row: an open card, a sheet's item, the knob (1.63:1 on --row)",
				},
				{
					name: "--field-gone",
					$value: "var(--night-1)",
				},
				{
					name: "--input",
					$value: "var(--ink)",
					$description: "the search field",
				},
				{
					name: "--input-ink",
					$value: "var(--ink-dark)",
				},
				{
					name: "--icon-backing",
					$value: "var(--sheet-well)",
					$description: "The dusk surface behind AWS artwork",
				},
				{
					$comment:
						"a row without an AWS icon: the letter tile, grey, with the name's first letter, on the icon's backing",
				},
				{
					name: "--letter-tile-fill",
					$value: "#aaa2bd",
					$type: "color",
					$description: "the dusk's grey; the letter on it 7.01:1",
				},
				{
					name: "--letter-tile-ink",
					$value: "var(--ground)",
				},
				{
					name: "--sub-n-w",
					$value: "2ch",
					$description: "a sub-group's count, two figures wide",
				},
				{
					$comment: "an inner scroller's bar in the page's colours",
				},
				{
					name: "--scroll-thumb",
					$value: "var(--ink-soft)",
				},
				{
					name: "--scroll-track",
					$value: "var(--inset)",
				},
				{
					name: "--foot-bg",
					$value: "var(--night-1)",
				},
				{
					name: "--track",
					$value: "var(--band)",
				},
				{
					name: "--selection-bg",
					$value: "var(--ink)",
				},
				{
					name: "--selection-ink",
					$value: "var(--ink-dark)",
				},
				{
					name: "--focus-under",
					$value: "var(--night-1)",
				},
				{
					name: "--link-line",
					$value: "#f4a6b180",
					$type: "color",
				},
				{
					name: "--mask",
					$value: "#000",
					$type: "color",
					$description: 'the opaque part of a mask: "drawn"',
				},
				{
					$comment:
						"the groups: the bar's buckets carried down to their plates and to the days of their rows",
				},
				{
					name: "--near",
					$value: "var(--coral)",
				},
				{
					name: "--near-text",
					$value: "var(--coral-text)",
					$description: "4.65:1 on --row",
				},
				{
					name: "--mid",
					$value: "var(--rose)",
				},
				{
					name: "--mid-text",
					$value: "var(--rose)",
					$description: "4.82:1 on --row",
				},
				{
					name: "--far",
					$value: "var(--violet-light)",
				},
				{
					name: "--far-text",
					$value: "var(--violet-light)",
					$description: "measured on --row",
				},
				{
					name: "--plate-quiet",
					$value: "var(--cloud)",
					$description: "a group with no bucket: 1.45:1 on --ground",
				},
				{
					name: "--plate-night",
					$value: "var(--row-gone)",
				},
				{
					$comment: "the heron, at the end of the line and asleep at the foot",
				},
				{
					name: "--heron",
					$value: "var(--ground)",
					$description: "on the rose band 8.90:1, the violet 3.69:1",
				},
				{
					$comment:
						"the figure and heading weights used in the register’s own artwork",
				},
				{
					name: "--w-medium",
					$value: "500",
				},
				{
					name: "--w-semi",
					$value: "600",
				},
				{
					name: "--t-title",
					$value: "var(--t-6)",
					$description: "the page's name: 48 on a phone, 64 wide",
				},
				{
					name: "--t-figure",
					$value: "var(--t-3)",
					$description: "a count in the bar: 22 on a phone, 36 wide",
				},
				{
					name: "--t-lede",
					$value: "var(--t-1)",
				},
				{
					$comment: "space and the page's edges",
				},
				{
					name: "--gutter",
					$value: "var(--s-4)",
				},
				{
					name: "--row-pad",
					$value: "var(--s-2)",
				},
				{
					name: "--stroke",
					$value: "3px",
					$description: "the plus of a knob, a tick: a bar, never a hairline",
				},
				{
					name: "--underline-offset",
					$value: "0.2em",
				},
				{
					name: "--page-max",
					$value: "90rem",
				},
				{
					name: "--rail-w",
					$value: "12rem",
				},
				{
					name: "--schedule-tile-width",
					$value: "305.46875px",
					$description:
						"Width of the existing desktop schedules rail, set by its longest schedule label.",
				},
				{
					name: "--upcoming-column-width",
					$value: "30rem",
				},
				{
					name: "--empty-w",
					$value: "9rem",
					$description:
						"the empty shelf's drawing: no wider than the plate's words and button need",
				},
				{
					$comment: "flat shadows and parts, from the steps",
				},
				{
					name: "--shadow-off",
					$value: "var(--s-2)",
					$description: "a flat shadow, down and right",
				},
				{
					name: "--btn-off",
					$value: "var(--s-1)",
				},
				{
					name: "--icon-box",
					$value: "calc(var(--register-icon-size) + 2 * var(--icon-padding))",
				},
				{
					name: "--icon-padding",
					$value: "3px",
				},
				{
					name: "--icon-corner",
					$value: "6px",
				},
				{
					name: "--register-icon-size",
					$value: "var(--s-5)",
				},
				{
					name: "--row-knob",
					$value: "var(--s-6)",
				},
				{
					name: "--group-knob",
					$value: "var(--s-5)",
				},
				{
					name: "--group-plate-min",
					$value: "16.25rem",
					$description:
						"the least width of a group's plate: a folding year's plate, count, words and plus, so no plate is narrower and every plus stands on one line",
				},
				{
					name: "--group-plate-min-phone",
					$value: "15.25rem",
					$description: "the same least width at a phone's smaller count",
				},
				{
					name: "--bar-plus",
					$value: "var(--s-3)",
				},
				{
					name: "--knob-turn",
					$value: "90deg",
					$description:
						"the plus's upright bar, turned flat to a minus when the row opens",
				},
				{
					name: "--tick-q",
					$value: "var(--s-2)",
				},
				{
					name: "--tick-y",
					$value: "var(--s-3)",
				},
				{
					name: "--thumb",
					$value: "var(--target)",
					$description: "the dial's thumb on a phone, a full target",
				},
				{
					name: "--grab",
					$value: "var(--s-8)",
					$description:
						"the wide range's thumb: the hand's grip around the sun's foot",
				},
				{
					name: "--knob",
					$value: "var(--target)",
				},
				{
					name: "--knob-core",
					$value: "var(--s-4)",
				},
				{
					name: "--foot-h",
					$value: "calc(var(--target) + var(--s-3))",
					$description: "56: one line, the most a fixed bar may take",
				},
				{
					name: "--ruler-h",
					$value: "calc(var(--s-7) + var(--control-gap))",
				},
				{
					name: "--cell-h",
					$value: "var(--s-8)",
				},
				{
					name: "--ray-h",
					$value: "var(--s-2)",
				},
				{
					name: "--head-clearance",
					$value: "var(--s-7)",
					$description:
						"Clearance above the Next to go plate and from its bottom to the stage",
				},
				{
					$comment:
						"Desktop rows reserve space for the longest date and countdown.",
				},
				{
					name: "--when-w",
					$value: "calc(var(--s-8) * 3.5)",
				},
				{
					name: "--row-line-h",
					$value: "calc(var(--lh-wrap) * 2em + var(--s-3) * 2)",
					$description: "every row two lines tall, so the list reads even",
				},
				{
					name: "--out-mark",
					$value: "var(--s-4)",
				},
				{
					name: "--out-drop",
					$value: "-0.125em",
					$description:
						"the leaving mark on the text's baseline, as the system's",
				},
				{
					name: "--date-w",
					$value: "10.5ch",
					$description:
						"The column fits the longest short-month date without shifting its neighbours.",
				},
				{
					$comment:
						"the horizon's own geometry, on a phone first (the wider widths' at the file's end)",
				},
				{
					name: "--stage-h",
					$value: "7rem",
				},
				{
					name: "--band-h",
					$value: "2.25rem",
					$description: "each of the three bands above the horizon",
				},
				{
					name: "--sun-d",
					$value: "9rem",
				},
				{
					name: "--sun-rise",
					$value: "6.5rem",
					$description:
						"how far the sun stands up when every dated service is still ahead",
				},
				{
					name: "--rest-up",
					$value: "calc(var(--rise-f) * min(var(--sun-rise), var(--sun-d)))",
				},
				{
					$comment:
						"the entrance: the sun starts high, near the top of the sky, and sinks to its place behind the cloud",
				},
				{
					name: "--enter-drop",
					$value: "calc(var(--stage-h) - var(--s-2) - var(--rest-up))",
				},
				{
					name: "--axis-l",
					$value: "1.5rem",
				},
				{
					name: "--axis-r",
					$value: "4.75rem",
				},
				{
					name: "--heron-w",
					$value: "3.25rem",
					$description: "the figure's box",
				},
				{
					name: "--heron-r",
					$value: "var(--gutter)",
				},
				{
					name: "--heron-in",
					$value: "var(--s-4)",
					$description:
						"the scene's heron stands a little in from the line's end, so the late sun passes behind it",
				},
				{
					$comment: "the heron's tilt and reach during a peck",
				},
				{
					name: "--peck-tilt",
					$value: "-35deg",
				},
				{
					name: "--peck-reach",
					$value: "-110deg",
				},
				{
					name: "--peck-hip",
					$value: "36px 62px",
				},
				{
					name: "--peck-base",
					$value: "27px 50px",
				},
				{
					$comment:
						"the heron in flight, in the drawing's own units (60 x 100): the bird's centre, how far below the standing bird it flies, its wing's root; and how far it flies, out of the window to the left",
				},
				{
					name: "--fly-origin",
					$value: "30px 50px",
				},
				{
					name: "--fly-drop",
					$value: "15px",
				},
				{
					name: "--wing-root",
					$value: "28px 48px",
				},
				{
					name: "--fly-away",
					$value: "calc(-100vw - 100%)",
				},
				{
					name: "--mh-sun-rise",
					$value: "-10px",
					$description:
						"the masthead logo's sun starts this far up, in the logo's own 64 units, and sinks to its place",
				},
				{
					$comment: "the groups' drawings at play, in the drawing's own units",
				},
				{
					name: "--play-rise",
					$value: "-30px",
				},
				{
					name: "--play-slide",
					$value: "-48px",
				},
				{
					name: "--play-under",
					$value: "30px",
				},
				{
					name: "--play-drop",
					$value: "-26px",
				},
				{
					name: "--turn-origin",
					$value: "80px 70px",
				},
				{
					name: "--cloud-w",
					$value: "4.75rem",
				},
				{
					name: "--cloud-dx",
					$value: "-1.75rem",
					$description: "the cloud's left edge from the sun's left edge",
				},
				{
					name: "--cloud-y",
					$value: "calc(var(--st-2) - var(--cloud-w) * 3 / 50)",
					$description:
						"Aligns the cloud's flat edge, 3 drawing units above its box bottom, with the stripe",
				},
				{
					name: "--cloud-max",
					$value: "0.8",
					$description: "how far along the line it follows the sun",
				},
				{
					$comment:
						"the stripes that cut the sun near the line, measured up from it: gap, disc, gap, disc ...",
				},
				{
					name: "--st-1",
					$value: "0.4rem",
				},
				{
					name: "--st-2",
					$value: "0.85rem",
				},
				{
					name: "--st-3",
					$value: "1.2rem",
				},
				{
					name: "--st-4",
					$value: "1.95rem",
				},
				{
					name: "--st-5",
					$value: "2.2rem",
				},
				{
					name: "--st-6",
					$value: "3.2rem",
				},
				{
					name: "--st-7",
					$value: "3.35rem",
				},
				{
					name: "--drawing-w",
					$value: "6rem",
				},
				{
					$comment:
						"the foot's sky in two bands up to its top; the half sun, at its highest, clear inside it",
				},
				{
					name: "--close-sky",
					$value: "calc(var(--band-h) + var(--s-5))",
				},
				{
					name: "--close-h",
					$value: "calc(var(--s-6) + var(--close-sky))",
				},
				{
					name: "--close-sun",
					$value: "8rem",
				},
			],
		},
		{
			$comment: "from a tablet's width on: the scene and the sun larger",
		},
		{
			selector: ":root",
			media: "(--q-small-screen)",
			tokens: [
				{ name: "--gutter", $value: "var(--s-6)" },
				{ name: "--stage-h", $value: "12rem" },
				{ name: "--band-h", $value: "3rem" },
				{ name: "--sun-d", $value: "13rem" },
				{ name: "--sun-rise", $value: "9rem" },
				{ name: "--cloud-w", $value: "6.5rem" },
				{ name: "--cloud-dx", $value: "-2.5rem" },
				{ name: "--axis-l", $value: "var(--s-7)" },
				{ name: "--axis-r", $value: "7rem" },
				{ name: "--heron-w", $value: "var(--s-8)" },
			],
		},
		{
			$comment:
				"from a desktop's width on: the words and the scene at their largest",
		},
		{
			selector: ":root",
			media: "(--q-register-wide)",
			tokens: [
				{ name: "--gutter", $value: "var(--s-7)" },
				{ name: "--t-title", $value: "var(--t-7)" },
				{ name: "--t-figure", $value: "var(--t-5)" },
				{ name: "--t-lede", $value: "var(--t-2)" },
				{ name: "--stage-h", $value: "17rem" },
				{ name: "--band-h", $value: "3.75rem" },
				{ name: "--sun-d", $value: "22rem" },
				{ name: "--sun-rise", $value: "16rem" },
				{ name: "--axis-l", $value: "8rem" },
				{ name: "--axis-r", $value: "10rem" },
				{ name: "--heron-w", $value: "5.5rem" },
				{ name: "--heron-r", $value: "3.5rem" },
				{ name: "--heron-in", $value: "var(--s-6)" },
				{ name: "--cloud-w", $value: "10rem" },
				{ name: "--cloud-dx", $value: "-4.5rem" },
				{ name: "--st-1", $value: "0.6rem" },
				{ name: "--st-2", $value: "1.2rem" },
				{ name: "--st-3", $value: "1.75rem" },
				{ name: "--st-4", $value: "2.75rem" },
				{ name: "--st-5", $value: "3.15rem" },
				{ name: "--st-6", $value: "4.6rem" },
				{ name: "--st-7", $value: "4.85rem" },
				{ name: "--drawing-w", $value: "10rem" },
				{ name: "--close-sun", $value: "12rem" },
			],
		},
	],
};
