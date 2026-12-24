export default {
	$description:
		"Conditions for Forest’s responsive layouts and input capabilities.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--q-forced-colors",
					$value: "(forced-colors: active)",
					$type: "string",
				},
				{
					name: "--q-setup-shallow",
					$value: "(max-height: 29.99rem)",
					$type: "string",
				},
				{
					name: "--q-setup-height",
					$value: "(max-height: 50rem)",
					$type: "string",
				},
				{
					name: "--q-setup-short",
					$value: "(max-height: 46.25rem)",
					$type: "string",
				},
				{
					name: "--q-page-short",
					$value: "(max-height: 47.99rem)",
					$type: "string",
				},
				{
					name: "--q-hover",
					$value: "(hover: hover)",
					$type: "string",
				},
				{
					name: "--q-precise-hover",
					$value: "(hover: hover) and (pointer: fine)",
					$type: "string",
				},
				{
					name: "--q-coarse-pointer",
					$value: "(pointer: coarse)",
					$type: "string",
				},
				{
					name: "--q-full-motion",
					$value: "(prefers-reduced-motion: no-preference)",
					$type: "string",
				},
				{
					name: "--q-reduced-motion",
					$value: "(prefers-reduced-motion: reduce)",
					$type: "string",
				},
			],
		},
	],
};
