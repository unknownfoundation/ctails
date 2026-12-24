export default {
	$description:
		"Roles for reading and confirmation sheets, source links and dimmed game states.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--section-gap",
					$value: "var(--space-5)",
				},
				{
					name: "--layer-sheet-veil",
					$value: "60",
					$type: "number",
					$description: "Document veil for custom sheets",
				},
				{
					name: "--layer-sheet",
					$value: "61",
					$type: "number",
					$description: "Custom sheets above the document veil",
				},
				{
					name: "--layer-notice",
					$value: "70",
					$description: "The notice stands above the current layer.",
				},
				{
					name: "--reading-sheet-width",
					$value: "calc(var(--space-8) * 10)",
					$description: "Width cap of the About reading shell",
				},
				{
					name: "--reading-sheet-inset",
					$value: "var(--space-5)",
					$description:
						"Padding around the reading shell, independent of the section gap",
				},
				{
					name: "--waiting-opacity",
					$value: "0.35",
					$type: "number",
					$description: "Waiting seats or controls behind the turn cue",
				},
				{
					name: "--done-opacity",
					$value: "0.6",
					$type: "number",
					$description: "Answered cards that still need to be readable",
				},
			],
		},
		{
			selector: "[data-product]",
			tokens: [
				{
					name: "--type-body",
					$value:
						"var(--text-weight) var(--type-1)/var(--line-height-text) var(--face-text)",
				},
				{
					name: "--type-subheading",
					$value:
						"var(--weight-head) var(--type-2)/var(--line-height-tight) var(--face-head)",
				},
				{
					name: "--type-label",
					$value:
						"var(--label-weight) var(--type-1)/var(--line-height-wrap) var(--face-text)",
				},
			],
		},
	],
};
