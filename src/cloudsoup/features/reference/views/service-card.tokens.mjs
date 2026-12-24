export default {
	$description: "Cloud Soup’s container widths for service cards.",
	items: [
		{
			selector: ":root",
			tokens: [
				{ name: "--q-card-head-room", $value: "(min-width: 40rem)" },
				{ name: "--q-card-single-track", $value: "(max-width: 55.999em)" },
				{ name: "--q-card-multiple-tracks", $value: "(min-width: 56em)" },
				{ name: "--q-card-tight", $value: "(max-width: 29rem)" },
			],
		},
	],
};
