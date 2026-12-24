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
					$description:
						"On a full-height sky the blue bands leave more room beneath them for the layered clouds.",
				},
				{
					name: "--band-low",
					$value: "22%",
				},
				{
					name: "--layer-back",
					$value: "62%",
					$description:
						"The 62%, 75% and 88% layers overlap toward the window foot so the front sea reads nearest.",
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
						"The aerostat rail leaves space for its width and clears the right edge of the scene.",
				},
				{
					name: "--rail-top",
					$value:
						"calc(var(--scene-top) + var(--space-8) * 3 + var(--space-6))",
					$description:
						"The rail starts below the sun and masthead so the summit stays clear.",
				},
				{
					name: "--rail-bottom",
					$value: "calc(var(--space-7) + var(--space-2))",
					$description:
						"The foot of the rail leaves room above the window edge for the aerostat at ground score.",
				},
				{
					name: "--rail-length",
					$value: "calc(100svh - var(--rail-top) - var(--rail-bottom))",
				},
				{
					name: "--fly-out",
					$value: "-100svh",
					$description:
						"the aerostat leaves by the band's whole height on a phone and by a whole screen on a desktop.",
				},
				{
					name: "--sink-back",
					$value: "4svh",
					$description:
						"back, middle and front cloud layers sink 4, 7 and 10% of the screen, so the nearer layers travel farther and the sky has depth.",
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
					$description:
						"at the summit the layers sink 60% of the screen, clear of the scene.",
				},
				{
					name: "--sack-scale",
					$value: "1.35",
					$description:
						"the thrown ballast is drawn 1.8× on a phone (about 20 px) and 1.35× beside the larger desktop aerostat, big enough to see it fall.",
				},
				{
					name: "--rise",
					$value: "50svh",
					$description:
						"on a desktop the aerostat enters from half a screen below, a rise long enough to watch.",
				},
				{
					name: "--flag-width",
					$value: "144px",
					$description:
						"The larger flag cloud and taller pole match the desktop aerostat and stay visible above the answer panel.",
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
					$description:
						"the two entrance clouds stand with their feet 6% under the window's foot so no edge shows, one 70% and one a full screen tall, together hiding the scene before they part.",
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
					$description:
						"the tall cloud moves 60% of the width aside and the low one sinks 80% of the screen, past its own 70% height, so the scene is uncovered.",
				},
				{
					name: "--part-2-sink",
					$value: "80svh",
				},
			],
		},
	],
};
