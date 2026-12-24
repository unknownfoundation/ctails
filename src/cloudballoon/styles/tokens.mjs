export default {
	$description:
		"Cloud Balloon's tokens: the quiz as a climb by aerostat. They follow the family's (the scale, the palettes,\n   the shared components' own), whose parts the page wears dressed by data-product=\"cloudballoon\"; these hold the world\n   (the sky, its clouds, the sun, the aerostat), the home's list, the dialogs' layout and the screens. Every colour,\n   length, radius and duration of the site's styles is a token here, named from a step of the family's scale or from a\n   role of its palettes; the blocks after the first hold from a width on. Not tokens: the media queries' widths,\n   keyframe offsets and unitless factors (line heights, scales, ratios).",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--q-balloon-wide",
					$value: "(min-width: 64rem)",
					$description: "Width where the sky and quiz use the desktop layout.",
				},
				{
					$comment:
						"colour: the picture's own (docs/family/manner.md, Balloon): the sky, its clouds, the aerostat",
				},
				{
					name: "--c-sky-high",
					$value: "#3a93dd",
					$type: "color",
					$description:
						"the high band; the masthead's heavy word, a chosen timer, the bright button's block",
				},
				{
					name: "--c-sky-middle",
					$value: "#63abe6",
					$type: "color",
					$description: "the middle band",
				},
				{
					name: "--c-sky-ground",
					$value: "var(--ground)",
					$description: "the ground of the world, #8cc5f0",
				},
				{
					name: "--c-cloud-front",
					$value: "#ffffff",
					$type: "color",
					$description: "the front layer",
				},
				{
					name: "--c-cloud-middle",
					$value: "#eef5fc",
					$type: "color",
				},
				{
					name: "--c-cloud-back",
					$value: "#dcebf8",
					$type: "color",
					$description: "the back layer",
				},
				{
					name: "--c-shade-front",
					$value: "#d4e6f6",
					$type: "color",
					$description: "each layer's flat shadow, one tone darker",
				},
				{
					name: "--c-shade-middle",
					$value: "#c6ddf2",
					$type: "color",
				},
				{
					name: "--c-shade-back",
					$value: "#bcd8f0",
					$type: "color",
				},
				{
					name: "--c-yellow",
					$value: "var(--right)",
					$description: "the envelope, the sun, #ffc83d",
				},
				{
					name: "--c-yellow-side",
					$value: "#e9a71f",
					$type: "color",
				},
				{
					name: "--c-navy",
					$value: "var(--edge)",
					$description:
						"gores, the flag's pole and cloth: the palette's role edge",
				},
				{
					name: "--c-ink",
					$value: "var(--ink)",
					$description: "#15203a",
				},
				{
					name: "--c-on-ink",
					$value: "#ffffff",
					$type: "color",
					$description:
						"the flag's words; an AWS icon's white tile in a row; a selection on the summit's yellow card",
				},
				{
					name: "--c-tile",
					$value: "#c9d3e2",
					$type: "color",
					$description:
						"the family's grey tile of an area without an icon: the sky's grey; the navy letter on it 10.6:1",
				},
				{
					name: "--c-tile-letter",
					$value: "#15203a",
					$type: "color",
				},
				{
					name: "--c-wicker",
					$value: "#9a6a3c",
					$type: "color",
				},
				{
					name: "--c-wicker-dark",
					$value: "#7a4f2a",
					$type: "color",
				},
				{
					name: "--c-sack",
					$value: "#d9b77e",
					$type: "color",
				},
				{
					name: "--c-sack-dark",
					$value: "#a8844a",
					$type: "color",
				},
				{
					name: "--mask-on",
					$value: "#ffffff",
					$type: "color",
					$description: "mask luminance for the envelope's darker side",
				},
				{
					name: "--mask-off",
					$value: "#000000",
					$type: "color",
				},
				{
					$comment:
						"type: Fredoka asks and names (headings, the question, the verdict), Atkinson Hyperlegible is read",
				},
				{
					name: "--fs-stem",
					$value: "var(--t-3)",
				},
				{
					name: "--fs-verdict",
					$value: "var(--t-4)",
				},
				{
					$comment: "space and measure",
				},
				{
					name: "--gutter",
					$value: "var(--s-4)",
				},
				{
					name: "--page",
					$value: "calc(var(--s-8) * 18.75)",
					$description: "75rem",
				},
				{
					name: "--card-w",
					$value: "calc(var(--s-8) * 10)",
					$description: "40rem",
				},
				{
					name: "--page-edge",
					$value: "var(--gutter)",
				},
				{
					name: "--tile",
					$value: "calc(var(--icon-s) + var(--line) * 2)",
					$description:
						"the 30 px service frame with a 24 px drawing on the quiz well",
				},
				{
					name: "--service-frame-corner",
					$value: "6px",
				},
				{
					name: "--main-face",
					$value: "var(--here-ink)",
					$description:
						"the window's main action: the warm accent a chosen option writes its figure in, as a face",
				},
				{
					name: "--main-ink",
					$value: "var(--here)",
					$description:
						"the words of the main action: the dark a chosen option takes as its face (12.6:1 on the accent)",
				},
				{
					name: "--main-edge",
					$value: "var(--here)",
					$description: "the block under the main action",
				},
				{
					name: "--question-actions-h",
					$value:
						"calc(var(--target-large) + var(--control-press-depth) + var(--control-gap) * 2)",
					$description:
						"the room that scrolling keeps clear of the sticky action in a question",
				},
				{
					name: "--quiz-icons-w",
					$value: "calc(var(--tile) * 3 + var(--s-1) * 2)",
					$description:
						"space for three complete tiles and the two gaps between them",
				},
				{
					name: "--mh-rise",
					$value: "var(--s-2)",
					$description: "the masthead's aerostat rises this little, once",
				},
				{
					$comment: "drawing sizes",
				},
				{
					name: "--meter-corner",
					$value: "var(--s-1)",
				},
				{
					$comment:
						"the sky on a phone: a band across the top; the aerostat travels along it, rising",
				},
				{
					$comment:
						"the family bar's height on a phone; a name of its own, apart from the timer's bar",
				},
				{
					name: "--fam-bar-h",
					$value: "var(--s-8)",
				},
				{
					name: "--scene-top",
					$value: "var(--s-7)",
					$description:
						"where a desktop's scene measures from: the sun and the aerostat's rail",
				},
				{
					name: "--sky-h",
					$value: "calc(var(--s-8) * 2 + var(--s-3))",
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
					$value: "calc(var(--s-7) + var(--s-2))",
				},
				{
					name: "--sun-x",
					$value: "calc(var(--s-4) * -1)",
				},
				{
					name: "--sun-y",
					$value: "calc(var(--s-4) * -1)",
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
					$value: "var(--s-2)",
					$description:
						"a ray's tip rounded by its own colour, 8 units of the sun's 200",
				},
				{
					name: "--sun-c",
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
					name: "--aero-w",
					$value: "calc(var(--s-7) + var(--s-2))",
					$description: "56 px",
				},
				{
					name: "--fly-start",
					$value: "calc(var(--s-8) + var(--s-7))",
					$description: "112 px: where the aerostat starts along the band",
				},
				{
					name: "--fly-end",
					$value: "var(--target)",
				},
				{
					name: "--fly-low",
					$value: "calc(var(--s-3) + var(--s-2))",
					$description: "the aerostat's foot above the band's foot",
				},
				{
					name: "--fly-rise",
					$value: "var(--s-5)",
					$description:
						"a phone: the band's height the score climbs, beside its length",
				},
				{
					name: "--fly-out",
					$value: "calc(var(--sky-h) * -1)",
					$description: "the end: up and out through the band's top",
				},
				{
					$comment:
						"how far each layer of clouds has sunk when the aerostat is at its highest (a phone's band), and at the summit",
				},
				{
					name: "--sink-back",
					$value: "var(--s-2)",
				},
				{
					name: "--sink-middle",
					$value: "var(--s-3)",
				},
				{
					name: "--sink-front",
					$value: "var(--s-4)",
				},
				{
					name: "--sink-out",
					$value: "var(--sky-h)",
				},
				{
					name: "--sack-scale",
					$value: "1.8",
					$description: "the ballast, about 20 px tall on a phone",
				},
				{
					name: "--flag-w",
					$value: "84px",
					$description: "the flag's small cloud",
				},
				{
					name: "--flag-pole-w",
					$value: "var(--s-1)",
				},
				{
					name: "--flag-pole-h",
					$value: "96px",
				},
				{
					name: "--flag-foot",
					$value: "calc(var(--flag-w) * 33 / 49 * 0.4)",
					$description: "the pole stands in the cloud, under its top",
				},
				{
					name: "--flag-from",
					$value: "calc(var(--flag-w) * 33 / 49)",
					$description: "the flag's cloud rises its own height into place",
				},
				{
					$comment:
						"the parting clouds on a phone: 148 px tall, inside the band; each travels its own width; the straight side and\n     its margin (the last 15 % of the drawing) lie beyond the window's edge",
				},
				{
					name: "--part-h",
					$value: "calc(var(--s-8) * 2 + var(--s-4) + var(--s-1))",
				},
				{
					name: "--part-w",
					$value: "calc(var(--part-h) * 49 / 33)",
				},
				{
					name: "--part-tail",
					$value: "calc(var(--part-w) * 0.15)",
				},
				{
					name: "--part-out",
					$value: "var(--part-w)",
				},
				{
					name: "--rise",
					$value: "var(--sky-h)",
					$description:
						"the entrance: the aerostat rises from under the band (a desktop: 50svh)",
				},
				{
					$comment: "motion: the family's tempos, a closed list",
				},
				{
					name: "--dur-open",
					$value: "var(--d-3)",
					$description: "a dialog, the notice, a new card landing",
				},
				{
					name: "--dur-say",
					$value: "var(--d-4)",
					$description: "the verdict lands under the choices",
				},
				{
					name: "--dur-step",
					$value: "var(--d-5)",
					$description: "the aerostat climbs or sinks one step",
				},
				{
					name: "--dur-fly",
					$value: "calc(var(--d-7) * 2)",
					$description:
						"the end: the aerostat's flight out, slow enough to watch from the summit",
				},
				{
					name: "--dur-sun",
					$value: "var(--d-6)",
					$description:
						"the sun answers: rays open and turn, or a small cloud crosses it",
				},
				{
					$comment:
						"the burner (a press on the aerostat): a step up is a fifth of the aerostat's height, each next press of one burn a\n     quarter of a step more; up over 900 ms, the flame burns 1400 ms after the last press, down over 1400 ms for each\n     height of the aerostat it has to fall (never under 1400 ms, never over three and a half times that)",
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
					$value: "var(--d-5)",
				},
				{
					name: "--puff-hold",
					$value: "var(--d-6)",
				},
				{
					name: "--puff-fall",
					$value: "var(--d-6)",
				},
				{
					name: "--puff-fall-most",
					$value: "3.5",
				},
				{
					name: "--dur-end",
					$value: "var(--d-6)",
					$description: "the end: the aerostat rises out, the sun grows",
				},
				{
					name: "--dur-part",
					$value: "var(--d-7)",
					$description: "the entrance: two clouds part",
				},
				{
					$comment: "the timer for an answer: the clock's tick",
				},
				{
					name: "--clock-tick",
					$value: "1s",
				},
				{
					$comment:
						"sound (src/sound.js): lengths read by the script; not motion",
				},
				{
					name: "--snd-strike",
					$value: "3ms",
				},
				{
					name: "--snd-attack",
					$value: "6ms",
				},
				{
					name: "--snd-tap",
					$value: "30ms",
				},
				{
					name: "--snd-tick",
					$value: "60ms",
				},
				{
					name: "--snd-note",
					$value: "140ms",
				},
				{
					name: "--snd-swish",
					$value: "420ms",
				},
				{
					name: "--snd-horn",
					$value: "420ms",
					$description:
						"the horn when the quiz's time is up, Cloud Forest's number for number",
				},
				{
					name: "--snd-soft",
					$value: "10ms",
				},
				{
					name: "--snd-bar",
					$value: "420ms",
				},
				{
					name: "--snd-lim-attack",
					$value: "3ms",
				},
				{
					name: "--snd-lim-release",
					$value: "120ms",
				},
			],
		},
		{
			$comment: "from a tablet's width on: a wider gutter",
		},
		{
			media: "(--q-tablet)",
			selector: ":root",
			tokens: [
				{
					name: "--gutter",
					$value: "var(--s-6)",
				},
			],
		},
		{
			$comment:
				"a desktop: the sky is the whole screen, the panel stands in it at the page's edge, the aerostat rides a rail beside it",
		},
		{
			media: "(--q-balloon-wide)",
			selector: ":root",
			tokens: [
				{
					name: "--fs-stem",
					$value: "var(--t-4)",
				},
				{
					name: "--fs-verdict",
					$value: "var(--t-5)",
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
					$value: "calc(var(--s-8) + var(--s-7))",
				},
				{
					name: "--sun-x",
					$value: "calc(var(--page-edge) - var(--s-7) - var(--s-2))",
				},
				{
					name: "--sun-y",
					$value: "calc(var(--scene-top) + var(--s-6))",
				},
				{
					name: "--aero-w",
					$value: "calc(var(--s-8) + var(--s-7) + var(--s-2))",
					$description: "120 px",
				},
				{
					name: "--rail-gap",
					$value: "calc(var(--s-7) + var(--s-2) + var(--s-4))",
					$description:
						"the aerostat's rail, this far from the page's right edge",
				},
				{
					name: "--rail-top",
					$value: "calc(var(--scene-top) + var(--s-8) * 3 + var(--s-6))",
				},
				{
					name: "--rail-bottom",
					$value: "calc(var(--s-7) + var(--s-2))",
				},
				{
					name: "--rail-len",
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
					name: "--flag-w",
					$value: "144px",
				},
				{
					name: "--flag-pole-h",
					$value: "132px",
				},
				{
					$comment:
						"the entrance's two clouds beside the panel: their feet under the window's foot, the lower one's height and the taller one's, how far the taller travels right and the lower sinks",
				},
				{
					name: "--part2-foot",
					$value: "-6svh",
				},
				{
					name: "--part2-low",
					$value: "70svh",
				},
				{
					name: "--part2-tall",
					$value: "100svh",
				},
				{
					name: "--part2-out",
					$value: "60vw",
				},
				{
					name: "--part2-sink",
					$value: "80svh",
				},
			],
		},
	],
};
