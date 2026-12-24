export default {
	$description:
		"The family's palettes, by role: one block a product, the same names in all four, so a shared part is\n   written once and dressed by the product it sits in. It comes after the scale's tokens and before the parts'; set\n   data-product=\"cloudsoup|cloudballoon|cloudforest|cloudsunset\" on <html> (or on any box, as the sheet does).\n   Every pair that carries a word is measured (the design system's sheet, its matrix): text 4.5:1, large type and the edge of a\n   control 3:1, a surface 1.25:1 off what it lies on. Starts from docs/family/manner.md and from what each product uses.\n\n   The layers, the same in every product:\n     ground            the page\n     surface           a row, a panel, a field, a quiet button lying on the ground\n     raised            a card lying on the ground (the question, an open entry)\n     well              a choice or a row lying on the raised card\n     sheet, sheet-well a sheet over the dimmed page, and what lies on it (equal to raised and well where they can be)\n   Words: ink and ink-soft on ground and surface; card-ink and card-soft on raised, well, sheet and sheet-well.\n   Edges: edge (the flat block under a control on the ground), card-edge (on a card), focus and card-focus (rings).\n   States, each a fill and the ink on it: act (the filled button), right, wrong, warn, picked, stamp, here (the\n   current tab); picked-edge is the stripe inside a picked choice. The `sample` mark has no role: it is the italic\n   word in the ink of the text it marks (the provenance tag styles). right, wrong, picked and stamp serve only Balloon and\n   Forest; bar, bar-late and bar-track only Forest. Disabled and locked take\n   no colour of their own: the well's fill, the soft ink, no block under them (lowered), and a word.\n   Shadow: a card's flat shadow, down and right, an object colour (MANNER rule 5 and the sheet of the kit).\n   Timer: bar-track, bar, bar-late. Veil: dim (flat; only opacity, never a blur). Faces close each block.",
	items: [
		{
			selector: '[data-product="cloudsoup"]',
			tokens: [
				{
					$comment: "white paper in two inks; green only where they overprint",
				},
				{
					name: "--ground",
					$value: "#ffffff",
					$type: "color",
				},
				{
					name: "--surface",
					$value: "#e1e5ec",
					$type: "color",
					$description:
						"a plate on the paper: it stands off the paper at 1.26:1",
				},
				{
					name: "--raised",
					$value: "#e1e5ec",
					$type: "color",
					$description: "a card on paper is a tint plate",
				},
				{
					name: "--well",
					$value: "#ffffff",
					$type: "color",
					$description: "a choice on the plate is paper again, 1.26:1",
				},
				{
					name: "--sheet",
					$value: "#ffffff",
					$type: "color",
					$description: "over the dimmed page",
				},
				{
					name: "--sheet-well",
					$value: "#e1e5ec",
					$type: "color",
				},
				{
					name: "--ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--ink-soft",
					$value: "#4a5263",
					$type: "color",
					$description: "Secondary ink for Soup’s supporting labels and notes.",
				},
				{
					name: "--card-ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--card-soft",
					$value: "#4a5263",
					$type: "color",
				},
				{
					name: "--edge",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--card-edge",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--focus",
					$value: "#1d6cc0",
					$type: "color",
					$description:
						"the blue plate, one tone darker: a ring of 3:1 on paper and on the plate",
				},
				{
					name: "--card-focus",
					$value: "#1d6cc0",
					$type: "color",
				},
				{
					name: "--link",
					$value: "#10131c",
					$type: "color",
					$description:
						"links are ink, underlined; the blue is for lines and meaning",
				},
				{
					name: "--card-link",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--obj-1",
					$value: "#ffd400",
					$type: "color",
				},
				{
					name: "--obj-2",
					$value: "#2a84de",
					$type: "color",
				},
				{
					name: "--obj-3",
					$value: "#2a6e00",
					$type: "color",
				},
				{
					name: "--act",
					$value: "#ffd400",
					$type: "color",
				},
				{
					name: "--act-ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--act-edge",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--card-act-edge",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--right",
					$value: "#2a6e00",
					$type: "color",
				},
				{
					name: "--right-ink",
					$value: "#ffffff",
					$type: "color",
				},
				{
					name: "--wrong",
					$value: "#c4cad5",
					$type: "color",
				},
				{
					name: "--wrong-ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--warn",
					$value: "#ffd400",
					$type: "color",
				},
				{
					name: "--warn-ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--picked",
					$value: "#a9cbf0",
					$type: "color",
				},
				{
					name: "--picked-ink",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--picked-edge",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--shadow",
					$value: "#2a84de",
					$type: "color",
					$description:
						"a card's flat shadow, down and right: an object colour",
				},
				{
					name: "--stamp",
					$value: "#2a84de",
					$type: "color",
				},
				{
					name: "--stamp-ink",
					$value: "#ffffff",
					$type: "color",
					$description: "large type only (22 px bold): 3.85:1",
				},
				{
					name: "--here",
					$value: "#1a1a2e",
					$type: "color",
				},
				{
					name: "--here-ink",
					$value: "#ffd400",
					$type: "color",
				},
				{
					name: "--bar-track",
					$value: "#e1e5ec",
					$type: "color",
				},
				{
					name: "--bar",
					$value: "#2a84de",
					$type: "color",
				},
				{
					name: "--bar-late",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--dim",
					$value: "rgb(16 19 28 / 0.6)",
					$type: "color",
				},
				{
					name: "--backing",
					$value: "#e1e5ec",
					$type: "color",
				},
				{
					name: "--card-backing",
					$value: "#ffffff",
					$type: "color",
					$description: "the light rounded backing under AWS's icon",
				},
				{
					name: "--sign-what",
					$value: "#2a84de",
					$type: "color",
				},
				{
					name: "--sign-when",
					$value: "#ffd400",
					$type: "color",
				},
				{
					name: "--sign-which",
					$value: "#2a6e00",
					$type: "color",
				},
				{
					name: "--sign-how",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--face-head",
					$value: '"Besley", Georgia, serif',
					$type: "fontFamily",
				},
				{
					name: "--w-head",
					$value: "800",
					$type: "number",
				},
				{
					name: "--face-text",
					$value: '"Atkinson Hyperlegible", system-ui, sans-serif',
					$type: "fontFamily",
				},
				{
					name: "--face-quote",
					$value: '"Source Serif 4", Georgia, serif',
					$type: "fontFamily",
				},
				{
					name: "--face-name",
					$value: '"Besley", Georgia, serif',
					$type: "fontFamily",
				},
			],
		},
	],
};
