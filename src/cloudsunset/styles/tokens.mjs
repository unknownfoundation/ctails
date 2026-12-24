export default {
	$description:
		"Cloud Sunset: the horizon kept, the list raised off its ground. One theme: dusk.\n   Bundled after the shared tokens (src/shared/tokens/scale.tokens.mjs): space (--space-*), type (--type-*, --line-height-*), radius (--radius-*), the target and motion\n   (--duration-*, --easing-*) are the family's steps; this file adds no step of its own, only names from them, the palette and\n   the drawing's own geometry. The register rows' sizes stand in entry-row.tokens.mjs and the scene's geometry in\n   scene.tokens.mjs, both imported after this file. The rules below read tokens only (bare 0, percentages of a box and unitless factors\n   excepted). The manner is the family's: flat fills, five forms, depth by overlap, a flat shadow\n   down-right, round by default, one joke. A gradient here is only ever hard stops: flat bands.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "the dusk palette keeps the horizon and list distinct",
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
					name: "--group-count-width",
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
					name: "--foot-background",
					$value: "var(--night-1)",
				},
				{
					name: "--track",
					$value: "var(--band)",
				},
				{
					name: "--selection-background",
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
					name: "--middle",
					$value: "var(--rose)",
				},
				{
					name: "--middle-text",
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
					name: "--weight-medium",
					$value: "500",
				},
				{
					name: "--weight-semi",
					$value: "600",
				},
				{
					name: "--type-figure-size",
					$value: "var(--type-3)",
					$description: "a count in the bar: 22 on a phone, 36 wide",
				},
				{
					name: "--type-lede-size",
					$value: "var(--type-1)",
				},
				{
					$comment: "space and the page's edges",
				},
				{
					name: "--gutter",
					$value: "var(--space-4)",
				},
				{
					name: "--row-padding",
					$value: "var(--space-2)",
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
					name: "--rail-width",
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
					name: "--empty-width",
					$value: "9rem",
					$description:
						"the empty shelf's drawing: no wider than the plate's words and button need",
				},
				{
					$comment: "flat shadows and parts, from the steps",
				},
				{
					name: "--shadow-off",
					$value: "var(--space-2)",
					$description: "a flat shadow, down and right",
				},
				{
					name: "--sheet-shadow-offset",
					$value: "var(--shadow-off) var(--shadow-off) 0 0",
				},
				{
					name: "--sheet-corner",
					$value: "var(--radius-3) var(--radius-3) 0 var(--radius-3)",
				},
				{
					name: "--button-offset",
					$value: "var(--space-1)",
				},
				{
					name: "--icon-box",
					$value: "var(--service-small-frame)",
				},
				{
					name: "--service-frame-corner",
					$value: "6px",
				},
				{
					name: "--row-knob",
					$value: "var(--space-6)",
				},
				{
					name: "--group-knob",
					$value: "var(--space-5)",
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
					$value: "var(--space-3)",
				},
				{
					name: "--knob-turn",
					$value: "90deg",
					$description:
						"the plus's upright bar, turned flat to a minus when the row opens",
				},
				{
					name: "--tick-quarter",
					$value: "var(--space-2)",
				},
				{
					name: "--tick-year",
					$value: "var(--space-3)",
				},
				{
					name: "--thumb",
					$value: "var(--target)",
					$description: "the dial's thumb on a phone, a full target",
				},
				{
					name: "--grab",
					$value: "var(--space-8)",
					$description:
						"the wide range's thumb: the hand's grip around the sun's foot",
				},
				{
					name: "--knob",
					$value: "var(--target)",
				},
				{
					name: "--knob-core",
					$value: "var(--space-4)",
				},
				{
					name: "--foot-height",
					$value: "calc(var(--target) + var(--space-3))",
					$description: "56: one line, the most a fixed bar may take",
				},
				{
					name: "--ruler-height",
					$value: "calc(var(--space-7) + var(--control-gap))",
				},
				{
					name: "--cell-height",
					$value: "var(--space-8)",
				},
				{
					name: "--ray-height",
					$value: "var(--space-2)",
				},
				{
					name: "--head-clearance",
					$value: "var(--space-7)",
					$description:
						"Clearance above the Next to go plate and from its bottom to the stage",
				},
				{
					name: "--out-mark",
					$value: "var(--space-4)",
				},
				{
					name: "--out-drop",
					$value: "-0.125em",
					$description:
						"the leaving mark on the text's baseline, as the system's",
				},
			],
		},
		{
			selector: ":root",
			media: "(--condition-small-screen)",
			tokens: [{ name: "--gutter", $value: "var(--space-6)" }],
		},
		{
			selector: ":root",
			media: "(--condition-desktop)",
			tokens: [
				{ name: "--gutter", $value: "var(--space-7)" },
				{ name: "--type-figure-size", $value: "var(--type-5)" },
				{ name: "--type-lede-size", $value: "var(--type-2)" },
			],
		},
	],
};
