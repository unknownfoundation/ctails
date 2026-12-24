export default {
	items: [
		{
			$comment:
				'---------- the marks: right and wrong, the cycle of plates, the status mark, the letter tile ----------\n   Right and wrong, a fill and the ink on it, each with its shape: right is a tick in a disc, wrong a cross in a disc,\n   and the word beside them ("Right", "Not this one").\n   Measured, each pair by the WCAG 2.2 formula:\n     Soup     right #2a6e00, white 6.31; on paper 6.31, on the tint 4.99 · wrong #b3261e, white 6.54; paper 6.54, tint 5.17\n     Balloon  right #1d7a3e, white 5.38; on the card 5.38, the well 4.26 · wrong #b3261e, white 6.54; card 6.54, well 5.18\n     Forest   right #2c7a4b (its stamp\'s green), cream 4.88; card 4.88, well 3.86 · wrong #a8372a, cream 6.00; card 6.00,\n              well 4.75\n     Sunset   right #8fdcaa, dusk ink 10.57; raised 5.99, well 4.42, dusk 10.57 · wrong #ff8a80, dusk ink 7.49; raised 4.24,\n              well 3.13, dusk 7.49  (Soup and Sunset judge no answer: the roles are drawn so the family has one set)',
		},
		{
			selector: '[data-product="cloudsoup"]',
			tokens: [
				{
					name: "--verdict-right",
					$value: "#2a6e00",
					$type: "color",
				},
				{
					name: "--verdict-right-ink",
					$value: "#ffffff",
					$type: "color",
				},
				{
					name: "--verdict-wrong",
					$value: "#b3261e",
					$type: "color",
				},
				{
					name: "--verdict-wrong-ink",
					$value: "#ffffff",
					$type: "color",
				},
				{
					$comment:
						"the status mark, Cloud Sunset's half sun in its coral, standing on a horizon of the ink. The coral alone is\n     1.86 to 2.15 on the four plates (the words carry the status); the horizon holds 12.7:1 and more on every plate.",
				},
				{
					name: "--status-sun",
					$value: "#f27a5d",
					$type: "color",
				},
				{
					name: "--status-line",
					$value: "#10131c",
					$type: "color",
				},
				{
					name: "--status-ink",
					$value: "#4a5263",
					$type: "color",
				},
				{
					$comment:
						"the letter tile: AWS's tile form (square corners, 32 px, inside the white edge) in the grey of the\n     tint, its letter in the ink: tile on its white edge 1.26, letter 14.68",
				},
				{
					name: "--letter-tile-fill",
					$value: "#e1e5ec",
					$type: "color",
				},
				{
					name: "--letter-tile-ink",
					$value: "#10131c",
					$type: "color",
				},
			],
		},
		{
			selector: '[data-product="cloudballoon"]',
			tokens: [
				{
					name: "--verdict-right",
					$value: "#1d7a3e",
					$type: "color",
				},
				{
					name: "--verdict-right-ink",
					$value: "#ffffff",
					$type: "color",
				},
				{
					name: "--verdict-wrong",
					$value: "#b3261e",
					$type: "color",
				},
				{
					name: "--verdict-wrong-ink",
					$value: "#ffffff",
					$type: "color",
				},
			],
		},
		{
			selector: '[data-product="cloudforest"]',
			tokens: [
				{
					name: "--verdict-right",
					$value: "#2c7a4b",
					$type: "color",
				},
				{
					name: "--verdict-right-ink",
					$value: "#fbf6ea",
					$type: "color",
				},
				{
					name: "--verdict-wrong",
					$value: "#a8372a",
					$type: "color",
				},
				{
					name: "--verdict-wrong-ink",
					$value: "#fbf6ea",
					$type: "color",
				},
			],
		},
		{
			selector: '[data-product="cloudsunset"]',
			tokens: [
				{
					name: "--verdict-right",
					$value: "#8fdcaa",
					$type: "color",
				},
				{
					name: "--verdict-right-ink",
					$value: "#1e1830",
					$type: "color",
				},
				{
					name: "--verdict-wrong",
					$value: "#ff8a80",
					$type: "color",
				},
				{
					name: "--verdict-wrong-ink",
					$value: "#1e1830",
					$type: "color",
				},
			],
		},
	],
};
