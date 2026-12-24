export default {
	$description:
		"Cloud Forest: the board, the setup, the end and the sheet of the deck. A stump at night, flat, in the family's manner.\n   The family's scale comes first in the bundle: every size, space, radius and duration below is named from its steps and adds none.\n   This file holds the night's palette, the gold and the stump. The rest of the colour, the type, the board's sizes, the setup's, the\n   motion, the sound and the animals' colours stand in the files imported after it in app.css; together they are the one home\n   of colour and of the board's own sizes, and the rules use only them and the scale.\n   One theme: the forest at night. Every shadow is a flat shape set off down and to the right; nothing glows.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "night and its forest (the manner's Forest palette)",
				},
				{
					name: "--night",
					$value: "var(--ground)",
					$type: "color",
				},
				{
					name: "--night-deep",
					$value: "#081009",
					$type: "color",
				},
				{
					name: "--cloud",
					$value: "#1d3b2b",
					$type: "color",
				},
				{
					name: "--green",
					$value: "var(--object-1)",
					$type: "color",
				},
				{
					name: "--green-dark",
					$value: "#2a6e4a",
					$type: "color",
				},
				{
					$comment:
						"the gold's block (a button's shadow) is parted from its face (the family's rule: \"a lifted face stands at least 2:1\n     off its block\"): the gold on it 2.70:1; the block on the night 3.98:1, on the paper 4.29:1",
				},
				{
					name: "--gold",
					$value: "var(--object-2)",
					$type: "color",
				},
				{
					name: "--gold-dark",
					$value: "#9a6c1a",
					$type: "color",
				},
				{
					name: "--gold-ink",
					$value: "var(--action-ink)",
					$type: "color",
				},
				{
					name: "--ink-muted",
					$value: "var(--ink-soft)",
					$type: "color",
				},
				{
					$comment:
						"the stump: bark, two ring tones, roots, the flat shadow of a thing lying on wood",
				},
				{
					name: "--wood",
					$value: "var(--object-3)",
					$type: "color",
				},
				{
					name: "--wood-dark",
					$value: "#7a4a2a",
					$type: "color",
				},
				{
					name: "--bark",
					$value: "#4e2e1a",
					$type: "color",
				},
				{
					name: "--root",
					$value: "#3a2214",
					$type: "color",
				},
				{
					name: "--wood-shadow",
					$value: "#3f2312",
					$type: "color",
				},
				{
					name: "--wood-window-shadow",
					$value: "#8b5639",
					$type: "color",
					$description: "Solid edge on the veiled table and the game chooser.",
				},
				{
					name: "--window-shadow-on-wood",
					$value: "var(--sheet-shadow-offset) var(--wood-shadow)",
				},
				{
					name: "--window-shadow-on-veil",
					$value: "var(--sheet-shadow-offset) var(--wood-window-shadow)",
				},
				{
					name: "--last-card-light-share",
					$value: 0.599,
					$description:
						"Height as a share of the Last card spotlight’s width, read by seats.mjs at every viewport.",
				},
				{
					name: "--lantern-pool-width",
					$value: "190px",
					$description:
						"Width of the lantern's pool of light; its height follows the table's one pool shape.",
				},
				{
					name: "--turn-light-color",
					$value: "color-mix(in srgb, var(--ray) 22%, transparent)",
					$description:
						"The table's one colour of light: the lantern's pool, the seat in turn and every place a press is wanted.",
					$type: "color",
				},
				{
					name: "--table-shade",
					$value: "color-mix(in srgb, var(--night-deep) 26%, transparent)",
					$description: "Fill of the table shade outside the two lights.",
					$type: "color",
				},
				{
					name: "--suit-window-width",
					$value: "324px",
					$description:
						"Width of the family sheet that asks for the next suit.",
				},
				{
					name: "--suit-key-size",
					$value: "64px",
					$description: "Side length of each suit key in the picker.",
				},
				{
					name: "--suit-key-gap",
					$value: "12px",
					$description: "Gap between adjacent keys in the suit picker.",
				},
				{
					name: "--hedgehog-cloud-width",
					$value: "128px",
					$description: "Width of the low cloud around the hedgehog.",
				},
				{
					name: "--hedgehog-cloud-height",
					$value: "91px",
					$description: "Height of the low cloud around the hedgehog.",
				},
				{
					name: "--pause-ground",
					$value: "color-mix(in srgb, var(--night-deep) 90%, transparent)",
					$description: "Ground of the full table pause cover.",
					$type: "color",
				},
				{
					name: "--pause-title-size",
					$value: "64px",
					$description: "Heading on the desktop pause cover.",
				},
				{
					name: "--pause-title-phone",
					$value: "48px",
					$description: "Heading on the phone pause cover.",
				},
				{
					name: "--pause-owl-size",
					$value: "112px",
					$description: "Desktop owl target on the pause cover.",
				},
				{
					name: "--pause-owl-phone",
					$value: "88px",
					$description: "Phone owl target on the pause cover.",
				},
				{
					name: "--pause-owl-clear",
					$value: "32px",
					$description: "Inactive margin around the owl target.",
				},
				{
					name: "--pause-bubble-width",
					$value: "12rem",
					$description: "Maximum width of the owl’s pause speech bubble.",
				},
				{
					name: "--pause-bubble-type",
					$value: "18px",
					$description: "Text size for the owl’s pause speech.",
				},
				{
					name: "--owl-bubble-edge",
					$value: "var(--gold)",
					$description:
						"The edge round every bubble of the owl, at the table and on the pause, the gold of the turn.",
				},
				{
					name: "--pause-peek-first",
					$value: "20s",
					$description: "Lower bound of the seeded wait before the owl peeks.",
				},
				{
					name: "--pause-peek-last",
					$value: "40s",
					$description: "Upper bound of the seeded wait before the owl peeks.",
				},
				{
					name: "--pause-peek-hold",
					$value: "1.6s",
					$description: "Time the sleepy owl holds an eye open.",
				},
				{
					name: "--pause-eye-transition",
					$value: "var(--pause-lid-close)",
					$description: "Default transition of the pause eyelid as it closes.",
				},
				{
					name: "--pause-lid-open",
					$value: "var(--duration-1)",
					$description: "Time for the owl to open an eye.",
				},
				{
					name: "--pause-lid-close",
					$value: "var(--duration-2)",
					$description: "Time for the owl to close its eye.",
				},
				{
					name: "--game-clock-size",
					$value: "1.25em",
					$description:
						"The elapsed clock under the game’s name, one step above its companion figure.",
				},
				{
					name: "--table-speech-time",
					$value: "8s",
					$description:
						"How long the table owl’s speech stays visible, including its fade.",
				},
				{
					name: "--owl-line-width",
					$value: "var(--owl-speech-width)",
					$description:
						"Available paper width of the table owl’s speech at phone size.",
				},
				{
					name: "--rules-card-phone",
					$value: "2.25rem",
					$description: "Rule card width on a phone.",
				},
				{
					name: "--winner-slot-width",
					$value: "153.6px",
					$description: "Desktop width of a place on the result stage.",
				},
				{
					name: "--winner-stage-width",
					$value: "704px",
					$description: "Width reserved for the podium stage at desktop size.",
				},
				{
					name: "--winner-phone-figure",
					$value: "var(--space-8)",
					$description:
						"Width of the winner’s stump drawing above the phone standings.",
				},
				{
					name: "--winner-head-radius",
					$value: "30px",
					$description:
						"Portrait radius in podium drawing units, read by the ring in game-end.css.",
				},
				{
					name: "--winner-phone-scale",
					$value: "calc(tan(atan2(var(--winner-phone-figure), 140px)))",
					$description:
						"The ratio of the drawn winner to the 140-unit podium SVG, so the ring’s gap reads in page pixels.",
				},
				{
					name: "--award-unit",
					$value: "calc(var(--duration-5) / 9)",
					$description:
						"A tenth of a second for each beat of the desktop awards.",
				},
				{
					name: "--winner-moment",
					$value: "var(--duration-5)",
					$description: "One hop and ring drawing in the phone results.",
				},
				{
					name: "--winner-rise",
					$value: "10px",
					$description:
						"Height of the first portrait hop on the phone results.",
				},
				{
					name: "--winner-grow",
					$value: "1.08",
					$description: "Scale of the winner’s portrait at the first hop.",
				},
				{
					name: "--winner-curve",
					$value: "var(--easing-celebrate)",
					$description: "Easing of the winner’s hop and ring on a phone.",
				},
				{
					name: "--winner-ring-gap",
					$value: "6px",
					$description: "Distance of the winner’s gold ring from the portrait.",
				},
				{
					name: "--winner-ring-width",
					$value: "3px",
					$description: "Stroke of the winner’s ring on phone results.",
				},
				{
					name: "--rules-desktop-type",
					$value: "1.125rem",
					$description: "Body type in the desktop rules sheet.",
				},
				{
					name: "--last-card-flight-time",
					$value: "var(--duration-3)",
					$description: "Last card’s flight from the raised card to the pile.",
				},
				{
					name: "--last-card-question-time",
					$value: "520ms",
					$description: "Time from the card landing to the question at rest.",
				},
				{
					name: "--last-card-verdict-time",
					$value: "320ms",
					$description: "Length of the Last card verdict swap.",
				},
				{
					name: "--last-card-effect-time",
					$value: "800ms",
					$description:
						"Length of the Last card question close and penalty transfer.",
				},
				{
					name: "--last-card-fold-time",
					$value: "var(--duration-2)",
					$description: "The closing part of the Last card effect.",
				},
				{
					name: "--hedgehog-shadow",
					$value: "4px 4px 0 rgb(0 0 0 / 0.32)",
					$description: "The hedgehog’s shadow on its cloud.",
				},
				{
					name: "--panel-shadow",
					$value: "var(--sheet-shadow-offset) var(--ink)",
				},
			],
		},
	],
};
