export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--condition-site-bar-maker",
					$value: "(min-width: 64rem)",
				},
				{
					name: "--condition-site-bar-close-items",
					$value: "(max-width: 56rem)",
				},
				{
					name: "--condition-site-bar-compact-row",
					$value: "(40rem < width < 48rem)",
				},
				{
					name: "--condition-site-bar-stacked-items",
					$value: "(max-width: 40rem)",
				},
				{
					name: "--condition-site-bar-short-project",
					$value: "(max-width: 21rem)",
				},
			],
		},
	],
};
