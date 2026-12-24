export default {
	$description: "Cloud Soup’s design values and roles on the family scale.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"---------- the paper and the inks (the palettes' roles) ----------",
				},
				{
					name: "--paper",
					$value: "var(--ground)",
					$description: "#ffffff",
				},
				{
					$comment:
						"--ink #10131c, every word: the palette's role as it stands",
				},
				{
					name: "--yellow",
					$value: "var(--object-1)",
					$description: "#ffd400, plate 1: under ink, never alone as a word",
				},
				{
					name: "--blue",
					$value: "var(--object-2)",
					$description:
						"#2a84de, plate 2: lines, the links of a diagram, large knocked-out type",
				},
				{
					name: "--blue-screen",
					$value: "#bcd9f5",
					$type: "color",
					$description: "the light partner of plate blue",
				},
				{
					$comment:
						"Green repeats the overprint of the yellow and the drawing blue.",
				},
				{
					name: "--green",
					$value: "var(--object-3)",
				},
				{
					name: "--knock",
					$value: "var(--ground)",
					$description: "type knocked out of a plate to the paper",
				},
				{
					name: "--tint",
					$value: "var(--surface)",
					$description:
						"#e1e5ec: a table's rows and the tabs; 1.26:1 off the paper",
				},
				{
					name: "--block",
					$value: "var(--ink)",
				},
				{
					$comment:
						"an inner scroller's bar, the thumb in the edge's tone on the surface's tone (14.68:1)",
				},
				{
					name: "--scroll-thumb",
					$value: "var(--edge)",
				},
				{
					name: "--scroll-track",
					$value: "var(--surface)",
				},
				{
					name: "--backing-on-plate",
					$value: "var(--card-backing)",
					$description: "#ffffff: an icon's backing on a plate or a tint",
				},
				{
					$comment:
						"---------- faces (shared/fonts/fonts.css) ----------\n     Besley, a Clarendon of the wood-type poster: the heavy letters of a printed sheet, the voice of the heads.\n     Atkinson Hyperlegible: no two letters mistaken (io1, gp3, S3, Il1); the bar's own face, so page and bar read as\n     one.",
				},
				{
					name: "--face-display",
					$value: "var(--face-head)",
				},
				{
					name: "--face",
					$value: "var(--face-text)",
				},
				{
					name: "--weight-text",
					$value: "var(--text-weight)",
				},
				{
					name: "--weight-strong",
					$value: "var(--label-weight)",
				},
				{
					name: "--weight-heavy",
					$value: "900",
					$type: "number",
					$description: "--weight-head (800) is the palette's",
				},
				{
					$comment:
						"type: the scale's seven steps (--type-1 16 … --type-7 64), and the sheet's own leading",
				},
				{
					$comment:
						"headings and labels use the family wrap leading so painted lines have room",
				},
				{
					name: "--line-height-head",
					$value: "var(--line-height-wrap)",
					$type: "number",
				},
				{
					name: "--plate-blue",
					$value: "#1f6dc2",
					$type: "color",
				},
				{
					name: "--vermilion",
					$value: "#c4371a",
					$type: "color",
				},
				{
					name: "--button-ring",
					$value: "#000000",
					$type: "color",
				},
				{
					name: "--track-tight",
					$value: "-0.015em",
					$type: "dimension",
				},
				{ name: "--yellow-screen", $value: "#fff1a0" },
				{ name: "--green-screen", $value: "#cde5b4" },
				{ name: "--vermilion-screen", $value: "#fbd6cc" },
				{ name: "--gap-title-lead", $value: "var(--space-4)" },
				{ name: "--gap-lead-section", $value: "var(--space-6)" },
				{ name: "--gap-panel", $value: "var(--space-7)" },
				{ name: "--gap-kind-subheading", $value: "var(--space-5)" },
				{ name: "--gap-subheading-item", $value: "var(--space-3)" },
				{ name: "--gap-subheading-subheading", $value: "var(--space-6)" },
				{ name: "--gap-item-item", $value: "var(--space-4)" },
				{ name: "--gap-line-line", $value: "var(--space-2)" },
				{ name: "--gap-row-sources", $value: "var(--space-1)" },
				{ name: "--heading-leading", $value: "1.2" },
				{ name: "--mark-glyph", $value: "0.9rem" },
				{ name: "--kind-diamond-scale", $value: "0.8" },
				{ name: "--mark-depth", $value: "var(--line-3)" },
				{ name: "--press-depth", $value: "var(--space-1)" },
				{ name: "--press-travel", $value: "var(--line-2)" },
				{ name: "--menu-icon", $value: "1.25rem" },
				{ name: "--menu-icon-well", $value: "1.625rem" },
				{ name: "--menu-icon-radius", $value: "0.375rem" },
				{
					$comment:
						"---------- space: the scale's steps (--space-1 4 … --space-8 64) ----------",
				},
				{
					name: "--gutter",
					$value: "var(--space-4)",
					$description: "the phone's side margin",
				},
				{
					name: "--gutter-wide",
					$value: "var(--space-7)",
					$description: "the desktop's",
				},
				{
					name: "--well-padding",
					$value: "var(--space-1)",
					$description: "round an AWS icon on its backing",
				},
				{
					name: "--overlap",
					$value: "calc(var(--space-5) + var(--space-1))",
					$description: "how far the group plate rides up onto the title plate",
				},
				{
					$comment:
						"Cloud Soup's own gesture on its large masthead: the name on the page's yellow plate",
				},
				{
					$comment:
						"---------- radii: the scale's (round is the default; one straight cut a thing) ----------",
				},
				{
					name: "--radius-icon",
					$value: "var(--radius-1)",
					$description: "8: an icon's backing, a badge",
				},
				{
					name: "--radius-row",
					$value: "var(--radius-2)",
					$description: "14: AWS's tint, a row of results, a field's well",
				},
				{
					name: "--radius-card",
					$value: "var(--radius-3)",
					$description: "22: a card, a zone, a group's plate, a kind's plate",
				},
				{
					name: "--radius-pill",
					$value: "var(--radius-round)",
				},
				{
					$comment:
						"---------- sizes: drawing geometry, built of steps ----------",
				},
				{
					$comment: "--icon-small uses the family icon size",
				},
				{
					name: "--icon-medium",
					$value: "var(--space-6)",
					$description: "32",
				},
				{
					name: "--icon-large",
					$value: "calc(var(--icon-medium) + var(--space-3))",
					$description:
						"44: the well around a 32 px icon on a service plate and in an area's list, a 6 px edge",
				},
				{
					name: "--sign-radius",
					$value: "calc(var(--radius-1) / 2)",
					$description:
						"the square and the diamond keep their corners: a sign is a shape",
				},
				{
					name: "--sign-head",
					$value: "1.35em",
					$type: "dimension",
				},
				{
					name: "--sign-off",
					$value: "0.14em",
					$type: "dimension",
				},
				{
					name: "--diamond-turn",
					$value: "45deg",
					$type: "dimension",
				},
				{
					name: "--diamond-scale",
					$value: "0.78",
					$type: "number",
				},
				{
					name: "--bit-tilt",
					$value: "-8deg",
					$type: "angle",
					$description:
						"a letter rising out of the bowl leans back at the top of its rise",
				},
				{
					name: "--line-2",
					$value: "2px",
					$type: "dimension",
				},
				{
					name: "--line-3",
					$value: "3px",
					$type: "dimension",
				},
				{
					name: "--underline-thickness",
					$value: "2px",
					$type: "dimension",
				},
				{
					name: "--underline-thickness-strong",
					$value: "3px",
					$type: "dimension",
				},
				{
					name: "--underline-offset",
					$value: "0.2em",
					$type: "dimension",
					$description: "weights, not steps",
				},
				{
					name: "--focus-width",
					$value: "3px",
					$type: "dimension",
				},
				{
					name: "--focus-off",
					$value: "2px",
					$type: "dimension",
				},
				{
					name: "--face-question",
					$value: "var(--face-quote)",
					$description: "the serif face of a group’s editorial question",
				},
				{ $conditions: "src/cloudsoup/config/conditions.mjs" },
				{
					name: "--side-width",
					$value: "14rem",
					$type: "dimension",
				},
				{
					name: "--fam-height",
					$value: "0px",
					$type: "dimension",
					$description:
						"the family bar's real height, set by the page's script: the side column fills the window under it",
				},
				{
					name: "--tip-width",
					$value: "calc(var(--space-8) * 4)",
					$description: "a short column head's tip, 256",
				},
				{
					name: "--letter-tile-type",
					$value: "calc(var(--space-5) - var(--space-1))",
					$description: "a letter tile's letter in its tile's 32-unit grid",
				},
				{
					name: "--page-width",
					$value: "70rem",
					$type: "dimension",
				},
				{
					name: "--sheet-max",
					$value: "var(--page-width)",
				},
				{
					name: "--overview-max",
					$value: "var(--page-width)",
				},
				{
					name: "--top-height",
					$value: "0px",
					$type: "dimension",
					$description:
						"the phone's top bar's real height, set by the page's script",
				},
				{
					name: "--marks-height",
					$value:
						"calc(var(--target) + var(--space-3) + 2 * var(--space-2) + var(--line-2))",
					$description:
						"the initial height of the pinned kind row before the browser measures it",
				},
				{
					name: "--row-height",
					$value: "var(--target)",
					$description: "the side menu's pointer row",
				},
				{
					name: "--menu-mark",
					$value: "var(--icon-small)",
				},
				{
					name: "--comparison-scrollbar",
					$value: "var(--space-2)",
					$description:
						"the horizontal scrollbar visible when a table still has more columns to show",
				},
				{
					name: "--icon-button",
					$value: "var(--target)",
				},
				{
					name: "--bowl-drawing-width",
					$value: "300px",
					$type: "dimension",
				},
				{
					name: "--bowl-drawing-height",
					$value: "243px",
					$type: "dimension",
				},
				{
					name: "--bowl-type",
					$value: "var(--type-7)",
					$description: "the knocked-out letters, in the bowl's own grid",
				},
				{
					name: "--empty-art",
					$value: "calc(var(--space-8) * 4)",
				},
				{
					name: "--follow-min",
					$value: "var(--space-5)",
					$description:
						"the reading line's least distance under the tabs (read by the page's script)",
				},
				{
					$comment:
						"---------- motion: the scale's two tempos (a closed list) ----------",
				},
				{
					$comment:
						"Register: nothing travels in and the head never moves. Under each of its things lies a print in the second ink,\n     out of register by a step to its own side (the plate's blue up and left, the tab's yellow down and right, the\n     letters' blue left and a little down); the three come into register over 1400 ms, as a print does, and are gone.",
				},
				{
					name: "--register-first-from",
					$value:
						"translate(calc(var(--space-3) * -1), calc(var(--space-3) * -1))",
				},
				{
					name: "--register-second-from",
					$value: "translate(var(--space-3), var(--space-3))",
				},
				{
					name: "--register-third-from",
					$value: "translate(calc(var(--space-2) * -1), var(--space-1))",
				},
				{
					name: "--register-tile-from",
					$value:
						"calc(var(--space-3) * -1) calc(var(--space-3) * -1) 0 var(--blue)",
					$description:
						"a group's tile: the plate's blue print, the plate's step, as a flat shadow",
				},
				{
					name: "--register-bowl-yellow-from",
					$value:
						"translate(calc(var(--space-2) * -1), calc(var(--space-2) * -1))",
				},
				{
					name: "--register-bowl-blue-from",
					$value: "translate(var(--space-2), var(--space-2))",
				},
				{
					name: "--dur-register",
					$value: "var(--duration-6)",
					$description: "1 Register: the entrance, 1400 ms",
				},
				{
					name: "--dur-name",
					$value: "var(--duration-6)",
					$description:
						"2 Name: the words grow out of the initials, which stand in their places, 1400 ms",
				},
				{
					name: "--delay-name",
					$value: "var(--duration-1)",
					$description: "the initials stand together first",
				},
				{
					name: "--dur-open",
					$value: "var(--duration-3)",
					$description: "5 a drawer, a sheet, a row opening",
				},
				{
					name: "--name-shift",
					$value: "-0.25em",
					$type: "dimension",
				},
			],
		},
	],
};
