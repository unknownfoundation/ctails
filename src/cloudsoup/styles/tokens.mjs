export default {
	$description: "Cloud Soup’s design values and roles on the family scale.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--q-overview-compact",
					$value: "(width < 30rem)",
					$description:
						"Width where the reference overview uses its compact grid.",
				},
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
					$value: "var(--obj-1)",
					$description: "#ffd400, plate 1: under ink, never alone as a word",
				},
				{
					name: "--blue",
					$value: "var(--obj-2)",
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
					$value: "var(--obj-3)",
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
					name: "--w-text",
					$value: "var(--text-w)",
				},
				{
					name: "--w-strong",
					$value: "var(--label-w)",
				},
				{
					name: "--w-heavy",
					$value: "900",
					$type: "number",
					$description: "--w-head (800) is the palette's",
				},
				{
					$comment:
						"type: the scale's seven steps (--t-1 16 … --t-7 64), and the sheet's own leading",
				},
				{
					$comment:
						"headings and labels use the family wrap leading so painted lines have room",
				},
				{
					name: "--lh-head",
					$value: "var(--lh-wrap)",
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
				{ name: "--gap-title-lead", $value: "var(--s-4)" },
				{ name: "--gap-lead-section", $value: "var(--s-6)" },
				{ name: "--gap-panel", $value: "var(--s-7)" },
				{ name: "--gap-kind-sub", $value: "var(--s-5)" },
				{ name: "--gap-sub-item", $value: "var(--s-3)" },
				{ name: "--gap-sub-sub", $value: "var(--s-6)" },
				{ name: "--gap-item-item", $value: "var(--s-4)" },
				{ name: "--gap-line-line", $value: "var(--s-2)" },
				{ name: "--gap-row-sources", $value: "var(--s-1)" },
				{ name: "--heading-leading", $value: "1.2" },
				{ name: "--mark-glyph", $value: "0.9rem" },
				{ name: "--kind-diamond-scale", $value: "0.8" },
				{ name: "--mark-depth", $value: "var(--line-3)" },
				{ name: "--press-depth", $value: "var(--s-1)" },
				{ name: "--press-travel", $value: "var(--line-2)" },
				{ name: "--menu-icon", $value: "1.25rem" },
				{ name: "--menu-icon-well", $value: "1.625rem" },
				{ name: "--menu-icon-radius", $value: "0.375rem" },
				{
					$comment:
						"---------- space: the scale's steps (--s-1 4 … --s-8 64) ----------",
				},
				{
					name: "--gutter",
					$value: "var(--s-4)",
					$description: "the phone's side margin",
				},
				{
					name: "--gutter-wide",
					$value: "var(--s-7)",
					$description: "the desktop's",
				},
				{
					name: "--well-pad",
					$value: "var(--s-1)",
					$description: "round an AWS icon on its backing",
				},
				{
					name: "--overlap",
					$value: "calc(var(--s-5) + var(--s-1))",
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
					name: "--r-icon",
					$value: "var(--r-1)",
					$description: "8: an icon's backing, a badge",
				},
				{
					name: "--r-row",
					$value: "var(--r-2)",
					$description: "14: AWS's tint, a row of results, a field's well",
				},
				{
					name: "--r-card",
					$value: "var(--r-3)",
					$description: "22: a card, a zone, a group's plate, a kind's plate",
				},
				{
					name: "--r-pill",
					$value: "var(--r-round)",
				},
				{
					$comment:
						"---------- sizes: drawing geometry, built of steps ----------",
				},
				{
					$comment: "--icon-s 24 is system.css's",
				},
				{
					name: "--icon-m",
					$value: "var(--s-6)",
					$description: "32",
				},
				{
					name: "--icon-l",
					$value: "calc(var(--icon-m) + var(--s-3))",
					$description:
						"44: the well around a 32 px icon on a service plate and in an area's list, a 6 px edge",
				},
				{
					name: "--sign-r",
					$value: "calc(var(--r-1) / 2)",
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
					name: "--ul",
					$value: "2px",
					$type: "dimension",
				},
				{
					name: "--ul-strong",
					$value: "3px",
					$type: "dimension",
				},
				{
					name: "--ul-off",
					$value: "0.2em",
					$type: "dimension",
					$description: "weights, not steps",
				},
				{
					name: "--focus-w",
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
					name: "--side-w",
					$value: "14rem",
					$type: "dimension",
				},
				{
					name: "--fam-h",
					$value: "0px",
					$type: "dimension",
					$description:
						"the family bar's real height, set by the page's script: the side column fills the window under it",
				},
				{
					name: "--tip-w",
					$value: "calc(var(--s-8) * 4)",
					$description: "a short column head's tip, 256",
				},
				{
					name: "--letter-tile-type",
					$value: "calc(var(--s-5) - var(--s-1))",
					$description: "a letter tile's letter in its tile's 32-unit grid",
				},
				{
					name: "--page-w",
					$value: "70rem",
					$type: "dimension",
				},
				{
					name: "--sheet-max",
					$value: "var(--page-w)",
				},
				{
					name: "--overview-max",
					$value: "var(--page-w)",
				},
				{
					name: "--top-h",
					$value: "0px",
					$type: "dimension",
					$description:
						"the phone's top bar's real height, set by the page's script",
				},
				{
					name: "--marks-h",
					$value:
						"calc(var(--target) + var(--s-3) + 2 * var(--s-2) + var(--line-2))",
					$description:
						"the initial height of the pinned kind row before the browser measures it",
				},
				{
					name: "--row-h",
					$value: "var(--target)",
					$description: "the side menu's pointer row",
				},
				{
					name: "--menu-mark",
					$value: "var(--icon-s)",
				},
				{
					name: "--comparison-scrollbar",
					$value: "var(--s-2)",
					$description:
						"the horizontal scrollbar visible when a table still has more columns to show",
				},
				{
					name: "--icon-btn",
					$value: "var(--target)",
				},
				{
					name: "--bowl-w",
					$value: "300px",
					$type: "dimension",
				},
				{
					name: "--bowl-h",
					$value: "243px",
					$type: "dimension",
				},
				{
					name: "--bowl-type",
					$value: "var(--t-7)",
					$description: "the knocked-out letters, in the bowl's own grid",
				},
				{
					name: "--empty-art",
					$value: "calc(var(--s-8) * 4)",
				},
				{
					name: "--follow-min",
					$value: "var(--s-5)",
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
					name: "--reg-a-from",
					$value: "translate(calc(var(--s-3) * -1), calc(var(--s-3) * -1))",
				},
				{
					name: "--reg-b-from",
					$value: "translate(var(--s-3), var(--s-3))",
				},
				{
					name: "--reg-c-from",
					$value: "translate(calc(var(--s-2) * -1), var(--s-1))",
				},
				{
					name: "--reg-tile-from",
					$value: "calc(var(--s-3) * -1) calc(var(--s-3) * -1) 0 var(--blue)",
					$description:
						"a group's tile: the plate's blue print, the plate's step, as a flat shadow",
				},
				{
					name: "--reg-bowl-a-from",
					$value: "translate(calc(var(--s-2) * -1), calc(var(--s-2) * -1))",
				},
				{
					name: "--reg-bowl-b-from",
					$value: "translate(var(--s-2), var(--s-2))",
				},
				{
					name: "--dur-register",
					$value: "var(--d-6)",
					$description: "1 Register: the entrance, 1400 ms",
				},
				{
					name: "--dur-name",
					$value: "var(--d-6)",
					$description:
						"2 Name: the words grow out of the initials, which stand in their places, 1400 ms",
				},
				{
					name: "--delay-name",
					$value: "var(--d-1)",
					$description: "the initials stand together first",
				},
				{
					name: "--dur-open",
					$value: "var(--d-3)",
					$description: "5 a drawer, a sheet, a row opening",
				},
				{
					name: "--name-shift",
					$value: "-0.25em",
					$type: "dimension",
				},
			],
		},
		{
			selector: ".soup-svc",
			tokens: [
				{ name: "--item-row-gap", $value: "var(--gap-item-item)" },
				{ name: "--item-column-gap", $value: "var(--s-6)" },
				{ name: "--card-heading-gap", $value: "var(--gap-line-line)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="1"]',
			tokens: [
				{ name: "--cyc", $value: "var(--yellow)" },
				{ name: "--cycle-light", $value: "var(--yellow-screen)" },
				{ name: "--cycle-text", $value: "var(--ink)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="2"]',
			tokens: [
				{ name: "--cyc", $value: "var(--green)" },
				{ name: "--cycle-light", $value: "var(--green-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="3"]',
			tokens: [
				{ name: "--cyc", $value: "var(--plate-blue)" },
				{ name: "--cycle-light", $value: "var(--blue-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="4"]',
			tokens: [
				{ name: "--cyc", $value: "var(--vermilion)" },
				{ name: "--cycle-light", $value: "var(--vermilion-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="rules"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--green)" },
				{ name: "--sec-light", $value: "var(--green-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--green)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="parts"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--plate-blue)" },
				{ name: "--sec-light", $value: "var(--blue-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--plate-blue)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="choose"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--vermilion)" },
				{ name: "--sec-light", $value: "var(--vermilion-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--vermilion)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="cost"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--yellow)" },
				{ name: "--sec-light", $value: "var(--yellow-screen)" },
				{ name: "--sec-words", $value: "var(--ink)" },
				{ name: "--sec-glyph", $value: "var(--yellow)" },
			],
		},
	],
};
