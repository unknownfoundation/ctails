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
					$description: "the sky's high band, the darker blue, at its top",
				},
				{
					name: "--band-low",
					$value: "26%",
					$description: "the band under it, the middle blue",
				},
				{
					name: "--layer-back",
					$value: "72%",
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
					$description: "the end: the sun grows",
				},
				{
					name: "--ray-rest",
					$value: "0.6",
					$description:
						"the rays folded behind the disc (their tips at 0.6 of 150 units)",
				},
				{
					name: "--ray-wide",
					$value: "1.3",
					$description: "the end: the rays open wide",
				},
				{
					name: "--ray-turn",
					$value: "30deg",
					$description: "a right answer: the rays turn a twelfth",
				},
				{
					name: "--ray-round",
					$value: "var(--space-2)",
					$description:
						"a ray's tip rounded by its own colour, 8 units of the sun's 200",
				},
				{
					name: "--sun-centre",
					$value: "100px",
					$description: "the sun's centre in its own drawing of 200 units",
				},
				{
					name: "--pass-from",
					$value: "-200px",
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
					$description: "112 px: where the aerostat starts along the band",
				},
				{
					name: "--fly-end",
					$value: "var(--target)",
				},
				{
					name: "--fly-low",
					$value: "calc(var(--space-3) + var(--space-2))",
					$description: "the aerostat's foot above the band's foot",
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
					$description: "the end: up and out through the band's top",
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
					$description: "the ballast, about 20 px tall on a phone",
				},
				{
					name: "--flag-width",
					$value: "84px",
					$description: "the flag's small cloud",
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
					$description: "the pole stands in the cloud, under its top",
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
					name: "--dur-open",
					$value: "var(--duration-3)",
					$description: "a dialog, the notice, a new card landing",
				},
				{
					name: "--dur-say",
					$value: "var(--duration-4)",
					$description: "the verdict lands under the choices",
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
					name: "--puff-step",
					$value: "0.2",
				},
				{
					name: "--puff-grow",
					$value: "0.25",
				},
				{
					name: "--puff-rise",
					$value: "var(--duration-5)",
				},
				{
					name: "--puff-hold",
					$value: "var(--duration-6)",
				},
				{
					name: "--puff-fall",
					$value: "var(--duration-6)",
				},
				{
					name: "--puff-fall-most",
					$value: "3.5",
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
	],
};
