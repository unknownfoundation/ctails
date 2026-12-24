export default {
	$description: "Screen predicates used by the family.",
	items: [
		{
			group: "width",
			tokens: [
				{
					name: "--condition-compact",
					$value: "(max-width: 24rem)",
					$description:
						"Width limit for controls to fit on the narrowest screens.",
				},
				{
					name: "--condition-phone",
					$value: "(max-width: 40rem)",
					$description: "Width limit for compact navigation and windows.",
				},
				{
					name: "--condition-under-tablet",
					$value: "(max-width: 47.99rem)",
					$description: "Widths below the tablet layout.",
				},
				{
					name: "--condition-tablet",
					$value: "(min-width: 48rem)",
					$description: "Width where the tablet spacing applies.",
				},
				{
					name: "--condition-under-desktop",
					$value: "(max-width: 63.99rem)",
					$description: "Width limit for the layout below desktop.",
				},
				{
					name: "--condition-desktop",
					$value: "(min-width: 64rem)",
					$description: "Width where the desktop layout applies.",
				},
				{
					name: "--condition-small-screen",
					$value: "(min-width: 40rem)",
					$description: "Width where small-screen controls gain room.",
				},
			],
		},
		{
			group: "preference",
			tokens: [
				{
					name: "--condition-forced-colors",
					$value: "(forced-colors: active)",
				},
				{
					name: "--condition-no-forced-colors",
					$value: "(forced-colors: none)",
				},
				{ name: "--condition-hover", $value: "(hover: hover)" },
				{
					name: "--condition-precise-hover",
					$value: "(hover: hover) and (pointer: fine)",
				},
				{ name: "--condition-coarse-pointer", $value: "(pointer: coarse)" },
				{
					name: "--condition-imprecise-input",
					$value: "(hover: none), (pointer: coarse)",
				},
				{
					name: "--condition-full-motion",
					$value: "(prefers-reduced-motion: no-preference)",
				},
				{
					name: "--condition-reduced-motion",
					$value: "(prefers-reduced-motion: reduce)",
				},
			],
		},
	],
};
