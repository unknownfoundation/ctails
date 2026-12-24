export default {
	$description: "Screen predicates used by the family.",
	items: [
		{
			group: "width",
			tokens: [
				{
					name: "--q-compact",
					$value: "(max-width: 24rem)",
					$description:
						"Width limit for controls to fit on the narrowest screens.",
				},
				{
					name: "--q-phone",
					$value: "(max-width: 40rem)",
					$description: "Width limit for compact navigation and windows.",
				},
				{
					name: "--q-under-tablet",
					$value: "(max-width: 47.99rem)",
					$description: "Widths below the tablet layout.",
				},
				{
					name: "--q-tablet",
					$value: "(min-width: 48rem)",
					$description: "Width where the tablet spacing applies.",
				},
				{
					name: "--q-under-desktop",
					$value: "(max-width: 63.99rem)",
					$description: "Width limit for the layout below desktop.",
				},
				{
					name: "--q-desktop",
					$value: "(min-width: 64rem)",
					$description: "Width where the desktop layout applies.",
				},
				{
					name: "--q-small-screen",
					$value: "(min-width: 40rem)",
					$description: "Width where small-screen controls gain room.",
				},
			],
		},
		{
			group: "preference",
			tokens: [
				{ name: "--q-forced-colors", $value: "(forced-colors: active)" },
				{ name: "--q-no-forced-colors", $value: "(forced-colors: none)" },
				{ name: "--q-hover", $value: "(hover: hover)" },
				{
					name: "--q-precise-hover",
					$value: "(hover: hover) and (pointer: fine)",
				},
				{ name: "--q-coarse-pointer", $value: "(pointer: coarse)" },
				{
					name: "--q-imprecise-input",
					$value: "(hover: none), (pointer: coarse)",
				},
				{
					name: "--q-full-motion",
					$value: "(prefers-reduced-motion: no-preference)",
				},
				{
					name: "--q-reduced-motion",
					$value: "(prefers-reduced-motion: reduce)",
				},
			],
		},
	],
};
