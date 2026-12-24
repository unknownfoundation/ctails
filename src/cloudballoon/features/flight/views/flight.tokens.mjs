export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"the sky on a phone: a band across the top; the aerostat travels along it, rising",
				},
				{
					$comment:
						"the family bar's height on a phone; a name of its own, apart from the timer's bar",
				},
				{
					name: "--fam-bar-height",
					$value: "var(--space-8)",
				},
				{
					name: "--scene-top",
					$value: "var(--space-7)",
					$description:
						"where a desktop's scene measures from: the sun and the aerostat's rail",
				},
				{
					name: "--sky-height",
					$value: "calc(var(--space-8) * 2 + var(--space-3))",
					$description: "140 px",
				},
				{
					name: "--band-high",
					$value: "38%",
					$description:
						"Two bands at 38% and 26% keep the upper sky visible above the three cloud layers.",
				},
				{
					name: "--band-low",
					$value: "26%",
					$description: "the band under it, the middle blue",
				},
				{
					name: "--layer-back",
					$value: "72%",
					$description:
						"The layers start at 72%, 82% and 92% of the band so successive clouds overlap at the foot and read as depth.",
				},
				{
					name: "--layer-middle",
					$value: "82%",
				},
				{
					name: "--layer-front",
					$value: "92%",
				},
				{
					name: "--sun",
					$value: "calc(var(--space-7) + var(--space-2))",
				},
				{
					name: "--sun-x",
					$value: "calc(var(--space-4) * -1)",
				},
				{
					name: "--sun-y",
					$value: "calc(var(--space-4) * -1)",
				},
				{
					name: "--sun-grow",
					$value: "1.6",
					$description:
						"the sun swells at the summit so the scene answers the ending.",
				},
				{
					name: "--pass-from",
					$value: "-200px",
					$description:
						"in the sun's 200 units, the 147-wide cloud starts fully off one side (−200) and ends fully past the other (230).",
				},
				{
					name: "--pass-to",
					$value: "230px",
					$description:
						"the cloud crossing the sun, in the sun's 200 units; the cloud is 147 of them wide",
				},
				{
					name: "--aerostat-width",
					$value: "calc(var(--space-7) + var(--space-2))",
					$description: "56 px",
				},
				{
					name: "--fly-start",
					$value: "calc(var(--space-8) + var(--space-7))",
					$description:
						"The rail begins clear of the masthead and the logo aerostat.",
				},
				{
					name: "--fly-end",
					$value: "var(--target)",
				},
				{
					name: "--fly-low",
					$value: "calc(var(--space-3) + var(--space-2))",
					$description:
						"The aerostat clears the foot of the sky band at its lowest score.",
				},
				{
					name: "--fly-rise",
					$value: "var(--space-5)",
					$description:
						"a phone: the band's height the score climbs, beside its length",
				},
				{
					name: "--fly-out",
					$value: "calc(var(--sky-height) * -1)",
					$description:
						"the aerostat leaves by the band's whole height on a phone and by a whole screen on a desktop.",
				},
				{
					$comment:
						"how far each layer of clouds has sunk when the aerostat is at its highest (a phone's band), and at the summit",
				},
				{
					name: "--sink-back",
					$value: "var(--space-2)",
				},
				{
					name: "--sink-middle",
					$value: "var(--space-3)",
				},
				{
					name: "--sink-front",
					$value: "var(--space-4)",
				},
				{
					name: "--sink-out",
					$value: "var(--sky-height)",
				},
				{
					name: "--sack-scale",
					$value: "1.8",
					$description:
						"the thrown ballast is drawn 1.8× on a phone (about 20 px) and 1.35× beside the larger desktop aerostat, big enough to see it fall.",
				},
				{
					name: "--flag-width",
					$value: "84px",
					$description:
						"The cloud and pole are sized to stand apart from the aerostat but fit together above the phone panel.",
				},
				{
					name: "--flag-pole-width",
					$value: "var(--space-1)",
				},
				{
					name: "--flag-pole-height",
					$value: "96px",
				},
				{
					name: "--cloud-ratio-width",
					$value: "49",
					$type: "number",
				},
				{
					name: "--cloud-ratio-height",
					$value: "33",
					$type: "number",
				},
				{
					name: "--flag-foot",
					$value:
						"calc(var(--flag-width) * var(--cloud-ratio-height) / var(--cloud-ratio-width) * 0.4)",
					$description:
						"the pole stands 0.4 of the cloud's height into it, so pole and cloud rise as one flag.",
				},
				{
					name: "--flag-from",
					$value:
						"calc(var(--flag-width) * var(--cloud-ratio-height) / var(--cloud-ratio-width))",
					$description: "the flag's cloud rises its own height into place",
				},
				{
					$comment:
						"the parting clouds on a phone: 148 px tall, inside the band; each travels its own width; the straight side and\n     its margin (the last 15 % of the drawing) lie beyond the window's edge",
				},
				{
					name: "--part-height",
					$value: "calc(var(--space-8) * 2 + var(--space-4) + var(--space-1))",
					$description:
						"the parting clouds are 148 px tall, about the band's 140 px, so the two halves cover the sky until they part.",
				},
				{
					name: "--part-width",
					$value:
						"calc(var(--part-height) * var(--cloud-ratio-width) / var(--cloud-ratio-height))",
				},
				{
					name: "--part-tail",
					$value: "calc(var(--part-width) * 0.15)",
				},
				{
					name: "--part-out",
					$value: "var(--part-width)",
				},
				{
					name: "--rise",
					$value: "var(--sky-height)",
					$description:
						"the entrance: the aerostat rises from under the band (a desktop: 50svh)",
				},
				{
					$comment: "motion: the family's tempos, a closed list",
				},
				{
					name: "--dur-step",
					$value: "var(--duration-5)",
					$description: "the aerostat climbs or sinks one step",
				},
				{
					name: "--dur-fly",
					$value: "calc(var(--duration-7) * 2)",
					$description:
						"the end: the aerostat's flight out, slow enough to watch from the summit",
				},
				{
					name: "--dur-sun",
					$value: "var(--duration-6)",
					$description:
						"the sun answers: rays open and turn, or a small cloud crosses it",
				},
				{
					$comment:
						"Burner motion: successive presses grow the lift, and the fall duration follows the distance travelled",
				},
				{
					name: "--puff-rise",
					$value: "var(--duration-5)",
				},
				{
					name: "--puff-fall",
					$value: "var(--duration-6)",
				},
				{
					name: "--dur-end",
					$value: "var(--duration-6)",
					$description: "the end: the aerostat rises out, the sun grows",
				},
				{
					name: "--dur-part",
					$value: "var(--duration-7)",
					$description: "the entrance: two clouds part",
				},
			],
		},
		{
			media: "(--condition-under-desktop)",
			selector: '.world:is([data-state="end"], [data-state="summit"])',
			tokens: [
				{
					name: "--sky-height",
					$value:
						"calc(2 * (var(--flag-pole-height) + var(--flag-foot) + var(--heading-gap)))",
					$description:
						"The phone finish sky needs room for the full pole above its midpoint.",
				},
				{ name: "--fly-out", $value: "calc(-1 * var(--sky-height))" },
			],
		},
		{
			media: "(--condition-under-tablet)",
			selector:
				'.script-ready :is([data-state="question"], [data-state="right"], [data-state="wrong"])',
			tokens: [
				{
					name: "--sky-height",
					$value: "calc(var(--space-8) + var(--space-5))",
					$description:
						"A shorter sky band leaves room for the question and its answers.",
				},
				{ name: "--aerostat-width", $value: "var(--space-6)" },
				{ name: "--fly-low", $value: "var(--space-2)" },
				{ name: "--fly-rise", $value: "var(--space-4)" },
			],
		},
	],
};
