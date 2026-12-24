export default {
	items: [
		{
			$comment: "from a tablet's width on: a wider gutter",
		},
		{
			media: "(--condition-tablet)",
			selector: ":root",
			tokens: [
				{
					name: "--gutter",
					$value: "var(--space-6)",
				},
			],
		},
		{
			$comment:
				"a desktop: the sky is the whole screen, the panel stands in it at the page's edge, the aerostat rides a rail beside it",
		},
		{
			media: "(--condition-desktop)",
			selector: ":root",
			tokens: [
				{
					name: "--font-size-stem",
					$value: "var(--type-4)",
				},
				{
					name: "--font-size-verdict",
					$value: "var(--type-5)",
				},
				{
					name: "--page-edge",
					$value:
						"max(var(--gutter), calc((100vw - var(--page)) / 2 + var(--gutter)))",
				},
				{
					name: "--band-high",
					$value: "30%",
				},
				{
					name: "--band-low",
					$value: "22%",
				},
				{
					name: "--layer-back",
					$value: "62%",
				},
				{
					name: "--layer-middle",
					$value: "75%",
				},
				{
					name: "--layer-front",
					$value: "88%",
					$description:
						"the front layer is the sea that reaches the window's foot",
				},
				{
					name: "--sun",
					$value: "calc(var(--space-8) + var(--space-7))",
				},
				{
					name: "--sun-x",
					$value: "calc(var(--page-edge) - var(--space-7) - var(--space-2))",
				},
				{
					name: "--sun-y",
					$value: "calc(var(--scene-top) + var(--space-6))",
				},
				{
					name: "--aerostat-width",
					$value: "calc(var(--space-8) + var(--space-7) + var(--space-2))",
					$description: "120 px",
				},
				{
					name: "--rail-gap",
					$value: "calc(var(--space-7) + var(--space-2) + var(--space-4))",
					$description:
						"the aerostat's rail, this far from the page's right edge",
				},
				{
					name: "--rail-top",
					$value:
						"calc(var(--scene-top) + var(--space-8) * 3 + var(--space-6))",
				},
				{
					name: "--rail-bottom",
					$value: "calc(var(--space-7) + var(--space-2))",
				},
				{
					name: "--rail-length",
					$value: "calc(100svh - var(--rail-top) - var(--rail-bottom))",
				},
				{
					name: "--fly-out",
					$value: "-100svh",
				},
				{
					name: "--sink-back",
					$value: "4svh",
				},
				{
					name: "--sink-middle",
					$value: "7svh",
				},
				{
					name: "--sink-front",
					$value: "10svh",
				},
				{
					name: "--sink-out",
					$value: "60svh",
				},
				{
					name: "--sack-scale",
					$value: "1.35",
				},
				{
					name: "--rise",
					$value: "50svh",
				},
				{
					name: "--flag-width",
					$value: "144px",
				},
				{
					name: "--flag-pole-height",
					$value: "132px",
				},
				{
					$comment:
						"the entrance's two clouds beside the panel: their feet under the window's foot, the lower one's height and the taller one's, how far the taller travels right and the lower sinks",
				},
				{
					name: "--part-2-foot",
					$value: "-6svh",
				},
				{
					name: "--part-2-low",
					$value: "70svh",
				},
				{
					name: "--part-2-tall",
					$value: "100svh",
				},
				{
					name: "--part-2-out",
					$value: "60vw",
				},
				{
					name: "--part-2-sink",
					$value: "80svh",
				},
			],
		},
	],
};
