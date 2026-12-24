export default {
	$description: "Cloud Soup’s container widths for service cards.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--condition-card-head-wrap",
					$value: "(width < 40rem)",
					$description:
						"Room below which the title plate and its heading need to wrap.",
				},
				{
					name: "--condition-card-head-room",
					$value: "(min-width: 40rem)",
					$description:
						"Room for the larger title and the horizontal section marks.",
				},
				{
					name: "--condition-card-single-track",
					$value: "(max-width: 55.999em)",
					$description:
						"Room where the mascot must stay out of the card head unless a checked date is shown.",
				},
				{
					name: "--condition-card-multiple-tracks",
					$value: "(min-width: 56em)",
					$description:
						"Room for the mascot beside the card heading and the extra detail and figure tracks.",
				},
				{
					name: "--condition-card-tight",
					$value: "(max-width: 29rem)",
					$description:
						"Room where the retirement state and replacement need a single column.",
				},
			],
		},
	],
};
