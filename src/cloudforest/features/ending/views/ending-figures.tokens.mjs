export default {
	items: [
		{
			$comment:
				"Each animal's three colours, on its whole figure (.podium-<animal>), as the shared sheet of the animals sets them",
		},
		{
			selector: ".podium-raccoon",
			tokens: [
				{ name: "--fur", $value: "#7b808c", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".podium-badger",
			tokens: [
				{ name: "--fur", $value: "#5b6273", $type: "color" },
				{ name: "--belly", $value: "#454c5e", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".podium-bear",
			tokens: [
				{ name: "--fur", $value: "#6b4429", $type: "color" },
				{ name: "--belly", $value: "#d9a46a", $type: "color" },
				{ name: "--paw", $value: "#4f321e", $type: "color" },
			],
		},
		{
			selector: ".podium-fox",
			tokens: [
				{ name: "--fur", $value: "#e8692f", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".podium-frog",
			tokens: [
				{ name: "--fur", $value: "#5cb96b", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#3f9a52", $type: "color" },
			],
		},
		{
			selector: ".podium-hare",
			tokens: [
				{ name: "--fur", $value: "#c98f58", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#a87545", $type: "color" },
			],
		},
		{
			selector: ".podium-owl",
			tokens: [
				{ name: "--fur", $value: "#efbf55", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#c4502c", $type: "color" },
			],
		},
	],
};
