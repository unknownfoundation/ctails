export default {
	$description:
		"The navigation bar and footer each use one palette per product.",
	items: [
		{
			$comment:
				"The bar's four dresses: the plate in the product's colour, its logo on a disc of the bar's ground. A page dresses it by data-product on <html>; the design system's sheet by data-dress on the bar. Every name 4.5:1 on its plate, every mark 3:1 on its disc.",
		},
		{
			selector: '[data-product="cloudsoup"] .fam, .fam[data-dress="cloudsoup"]',
			tokens: [
				{ name: "--fam-bg", $value: "#ffffff", $type: "color" },
				{ name: "--fam-ink", $value: "#10131c", $type: "color" },
				{ name: "--fam-line", $value: "#10131c", $type: "color" },
				{
					name: "--fam-here",
					$value: "#ffd400",
					$type: "color",
					$description: "the yellow: name 12.96",
				},
				{ name: "--fam-here-ink", $value: "#10131c", $type: "color" },
				{
					name: "--fam-disc",
					$value: "#ffffff",
					$type: "color",
					$description: "the logo on white, as everywhere: its blue 4.88",
				},
				{
					name: "--fam-focus",
					$value: "#1d6cc0",
					$type: "color",
					$description: "5.31 on the bar",
				},
				{
					name: "--fam-hover",
					$value: "#e7e8ec",
					$type: "color",
					$description: "the ink at 10 % on white",
				},
			],
		},
		{
			selector:
				'[data-product="cloudballoon"] .fam, .fam[data-dress="cloudballoon"]',
			tokens: [
				{ name: "--fam-bg", $value: "#f3f8fd", $type: "color" },
				{ name: "--fam-ink", $value: "#1f3566", $type: "color" },
				{ name: "--fam-line", $value: "#1f3566", $type: "color" },
				{
					name: "--fam-here",
					$value: "#3a93dd",
					$type: "color",
					$description: "its blue: name 4.92; the disc on it 3.07",
				},
				{ name: "--fam-here-ink", $value: "#15203a", $type: "color" },
				{
					name: "--fam-disc",
					$value: "#f3f8fd",
					$type: "color",
					$description: "the logo's cloud 3.07, its navy 11.17",
				},
				{
					name: "--fam-focus",
					$value: "#1f3566",
					$type: "color",
					$description: "11.17 on the bar",
				},
				{ name: "--fam-hover", $value: "#dde6f0", $type: "color" },
			],
		},
		{
			selector:
				'[data-product="cloudforest"] .fam, .fam[data-dress="cloudforest"]',
			tokens: [
				{ name: "--fam-bg", $value: "#0c1611", $type: "color" },
				{ name: "--fam-ink", $value: "#f1e8cf", $type: "color" },
				{ name: "--fam-line", $value: "#4f6b5c", $type: "color" },
				{
					name: "--fam-here",
					$value: "#efbf55",
					$type: "color",
					$description: "the gold: name 10.65; the disc on it 10.76",
				},
				{ name: "--fam-here-ink", $value: "#1b1408", $type: "color" },
				{
					name: "--fam-disc",
					$value: "#0c1611",
					$type: "color",
					$description: "the logo on the night: green 5.35, gold 10.76",
				},
				{ name: "--fam-focus", $value: "#efbf55", $type: "color" },
				{ name: "--fam-hover", $value: "#25302a", $type: "color" },
			],
		},
		{
			selector:
				'[data-product="cloudsunset"] .fam, .fam[data-dress="cloudsunset"]',
			tokens: [
				{ name: "--fam-bg", $value: "#1a1820", $type: "color" },
				{ name: "--fam-ink", $value: "#e9e4f0", $type: "color" },
				{ name: "--fam-line", $value: "#6a6282", $type: "color" },
				{
					name: "--fam-here",
					$value: "#f27a5d",
					$type: "color",
					$description: "the coral: name 6.28; the disc on it 6.46",
				},
				{ name: "--fam-here-ink", $value: "#1e1830", $type: "color" },
				{
					name: "--fam-disc",
					$value: "#1a1820",
					$type: "color",
					$description: "the logo on the dusk: violet 3.80, coral 6.46",
				},
				{ name: "--fam-focus", $value: "#f27a5d", $type: "color" },
				{ name: "--fam-hover", $value: "#302d37", $type: "color" },
			],
		},
		{
			$comment:
				"The foot's four dresses. The quiet button keeps one colour in every state: its face and block are the product's own raised panel or quiet button.",
		},
		{
			selector: '[data-product="cloudsoup"] .ft, .ft[data-dress="cloudsoup"]',
			tokens: [
				{
					$comment:
						"the paper's tint; the scene a printer's colour bar. Words 6.21 · link 14.68 · the button: the paper's face, the page's blue block",
				},
				{ name: "--ft-bg", $value: "#e1e5ec", $type: "color" },
				{ name: "--ft-ink", $value: "#4a5263", $type: "color" },
				{ name: "--ft-link", $value: "#10131c", $type: "color" },
				{ name: "--ft-focus", $value: "#1d6cc0", $type: "color" },
				{ name: "--ft-btn", $value: "#ffffff", $type: "color" },
				{ name: "--ft-btn-ink", $value: "#10131c", $type: "color" },
				{ name: "--ft-btn-edge", $value: "#2a84de", $type: "color" },
				{
					name: "--ft-scene-room",
					$value: "var(--s-5)",
					$description:
						"the room above the bowl, whose drawing reaches its own top, to the block's top edge: the words' own step",
				},
			],
		},
		{
			selector:
				'[data-product="cloudballoon"] .ft, .ft[data-dress="cloudballoon"]',
			tokens: [
				{
					$comment:
						"a white cloud rising into the sky's lightest band. Words 8.91 · link 11.94 · the button: the well's face 1.26 on white, navy block 11.94",
				},
				{ name: "--ft-bg", $value: "#ffffff", $type: "color" },
				{ name: "--ft-ink", $value: "#3b4a66", $type: "color" },
				{ name: "--ft-link", $value: "#1f3566", $type: "color" },
				{ name: "--ft-focus", $value: "#1f3566", $type: "color" },
				{ name: "--ft-btn", $value: "#d6e7f7", $type: "color" },
				{ name: "--ft-btn-ink", $value: "#15203a", $type: "color" },
				{ name: "--ft-btn-edge", $value: "#1f3566", $type: "color" },
				{
					name: "--ft-scene-bg",
					$value: "#8cc5f0",
					$type: "color",
					$description: "the sky behind the scene",
				},
				{
					name: "--ft-scene-room",
					$value: "var(--s-3)",
					$description:
						"the room added above the cloud, whose drawing keeps 12 of its own, so it stands the words' step below the plate's top edge",
				},
			],
		},
		{
			selector:
				'[data-product="cloudforest"] .ft, .ft[data-dress="cloudforest"]',
			tokens: [
				{
					$comment:
						"the night, three firs at the edge of the clearing. Words 10.08 · link 10.76 · the button: the moss face 1.50 on the night, a gold block 7.16",
				},
				{ name: "--ft-bg", $value: "#0c1611", $type: "color" },
				{ name: "--ft-ink", $value: "#c9bfa4", $type: "color" },
				{ name: "--ft-link", $value: "#efbf55", $type: "color" },
				{ name: "--ft-focus", $value: "#efbf55", $type: "color" },
				{ name: "--ft-btn", $value: "#1d3b2b", $type: "color" },
				{ name: "--ft-btn-ink", $value: "#f3ead2", $type: "color" },
				{ name: "--ft-btn-edge", $value: "#c99a35", $type: "color" },
			],
		},
		{
			selector:
				'[data-product="cloudsunset"] .ft, .ft[data-dress="cloudsunset"]',
			tokens: [
				{
					$comment:
						'the dusk, the sun half set. Words 10.51 · link 8.90 · the button: the "Next to go" panel\'s violet (1.85 on the dusk) on the coral block (6.28), cream words 8.4',
				},
				{ name: "--ft-bg", $value: "#1e1830", $type: "color" },
				{ name: "--ft-ink", $value: "#d3c6df", $type: "color" },
				{ name: "--ft-link", $value: "#f4a6b1", $type: "color" },
				{ name: "--ft-focus", $value: "#fbeee6", $type: "color" },
				{ name: "--ft-btn", $value: "#4d3d7b", $type: "color" },
				{ name: "--ft-btn-ink", $value: "#fbeee6", $type: "color" },
				{ name: "--ft-btn-edge", $value: "#f27a5d", $type: "color" },
			],
		},
	],
};
