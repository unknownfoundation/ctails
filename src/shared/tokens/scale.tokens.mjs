export default {
	$description:
		"The family's shared scale: the steps of space, type, radius and motion every world draws with.\n   A world links this file before its own tokens and names its own tokens from these steps; it adds no step of its\n   own. Colour is not here: each world's palette is its own (docs/family/manner.md).",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$conditions: "src/shared/tokens/conditions.tokens.mjs",
					$group: "width",
				},
				{
					$conditions: "src/shared/tokens/conditions.tokens.mjs",
					$group: "preference",
				},
				{
					$comment: "space: eight steps",
				},
				{
					name: "--space-1",
					$value: "0.25rem",
					$type: "dimension",
					$description: "4",
				},
				{
					name: "--space-2",
					$value: "0.5rem",
					$type: "dimension",
					$description: "8",
				},
				{
					name: "--space-3",
					$value: "0.75rem",
					$type: "dimension",
					$description: "12",
				},
				{
					name: "--space-4",
					$value: "1rem",
					$type: "dimension",
					$description: "16",
				},
				{
					name: "--space-5",
					$value: "1.5rem",
					$type: "dimension",
					$description: "24",
				},
				{
					name: "--space-6",
					$value: "2rem",
					$type: "dimension",
					$description: "32",
				},
				{
					name: "--space-7",
					$value: "3rem",
					$type: "dimension",
					$description: "48",
				},
				{
					name: "--space-8",
					$value: "4rem",
					$type: "dimension",
					$description: "64",
				},
				{
					$comment:
						"type: seven steps, none a near-twin of its neighbour; nothing a reader reads is under --type-1",
				},
				{
					name: "--type-1",
					$value: "1rem",
					$type: "dimension",
					$description: "16  text, labels, badges",
				},
				{
					name: "--type-2",
					$value: "1.125rem",
					$type: "dimension",
					$description: "18  lead text, a choice, a row's name",
				},
				{
					name: "--type-3",
					$value: "1.375rem",
					$type: "dimension",
					$description: "22  a small heading",
				},
				{
					name: "--type-4",
					$value: "1.75rem",
					$type: "dimension",
					$description: "28  a heading",
				},
				{
					name: "--type-5",
					$value: "2.25rem",
					$type: "dimension",
					$description: "36  a question, a section's name",
				},
				{
					name: "--type-6",
					$value: "3rem",
					$type: "dimension",
					$description: "48  a page's name on a phone, a large figure",
				},
				{
					name: "--type-7",
					$value: "4rem",
					$type: "dimension",
					$description: "64  a page's name on a desktop",
				},
				{
					name: "--line-height-text",
					$value: "1.5",
					$type: "number",
				},
				{
					name: "--line-height-tight",
					$value: "1.15",
					$type: "number",
				},
				{
					name: "--line-height-wrap",
					$value: "1.25",
					$type: "number",
					$description:
						"text that wraps: the lowest line box at which a selection of one line does not run over the next",
				},
				{
					name: "--line-height-inline-link",
					$value: "1.9",
					$type: "number",
					$description:
						"Room for every line of an inline link to keep its selection and focus paint",
				},
				{
					name: "--text-weight",
					$value: "400",
					$type: "number",
					$description: "Regular weight in the reading face",
				},
				{
					name: "--label-weight",
					$value: "700",
					$type: "number",
					$description: "Bold weight in the reading face",
				},
				{
					name: "--measure",
					$value: "34em",
					$type: "dimension",
					$description: "a reading line of 45 to 75 characters",
				},
				{
					$comment: "radius: round is the default",
				},
				{
					name: "--radius-1",
					$value: "0.5rem",
					$type: "dimension",
					$description: "8  a badge, a field",
				},
				{
					name: "--radius-2",
					$value: "0.875rem",
					$type: "dimension",
					$description: "14  a button, a row, a choice",
				},
				{
					name: "--radius-3",
					$value: "1.375rem",
					$type: "dimension",
					$description: "22  a card, a panel, a sheet",
				},
				{
					name: "--radius-4",
					$value: "2.25rem",
					$type: "dimension",
					$description: "36  a plate, a hero",
				},
				{
					name: "--radius-round",
					$value: "999px",
					$type: "dimension",
				},
				{
					$comment: "a target to tap",
				},
				{
					name: "--target",
					$value: "2.75rem",
					$type: "dimension",
					$description: "44",
				},
				{
					$comment:
						"motion: two tempos for interface and world motion.\n     The interface answers fast (duration-1 to duration-3): a person never waits for a control.\n     The world moves slowly enough to be watched (duration-4 to duration-7), over a distance the eye can follow: a sun that is\n     already down and sinks a little more, or a card that is simply there, is a defect.",
				},
				{
					name: "--duration-1",
					$value: "120ms",
					$type: "duration",
					$description: "a press",
				},
				{
					name: "--duration-2",
					$value: "200ms",
					$type: "duration",
					$description: "a state of a control changing in place",
				},
				{
					name: "--logo-start",
					$value: "100ms",
					$type: "duration",
					$description:
						"how long after a page opens its logo starts to move, the same on all four sites",
				},
				{
					name: "--duration-3",
					$value: "320ms",
					$type: "duration",
					$description: "a panel, a sheet or a row opening",
				},
				{
					name: "--duration-4",
					$value: "600ms",
					$type: "duration",
					$description:
						"a thing of the world arriving or turning: a card landing, a verdict",
				},
				{
					name: "--duration-5",
					$value: "900ms",
					$type: "duration",
					$description:
						"a move one follows across the screen: a card thrown, an aerostat climbing a layer",
				},
				{
					name: "--duration-6",
					$value: "1400ms",
					$type: "duration",
					$description:
						"a scene changing: the sky turning, counts filling, a hand dealt card by card",
				},
				{
					name: "--duration-7",
					$value: "2400ms",
					$type: "duration",
					$description:
						"a world's entrance, the longest: its main object travels at least its own height",
				},
				{
					name: "--duration-stagger",
					$value: "calc(var(--duration-1) / 2)",
					$description:
						"separates the seats and fireflies as they arrive in sequence",
				},
				{
					name: "--duration-snap",
					$value: "0ms",
					$type: "duration",
					$description:
						"an interface specimen that shows an instantaneous change",
				},
				{
					name: "--duration-millisecond",
					$value: "1ms",
					$type: "duration",
					$description:
						"converts the quiz clock's remaining milliseconds into a bar transition",
				},
				{
					name: "--easing-linear",
					$value: "linear",
					$description: "constant progress for the quiz clock and turning sun",
				},
				{
					name: "--easing-step-end",
					$value: "step-end",
					$description:
						"switches from one animation state to the next without fading",
				},
				{
					name: "--easing-out",
					$value: "cubic-bezier(0.16, 1, 0.3, 1)",
					$type: "cubicBezier",
					$description: "arrives and eases to rest",
				},
				{
					name: "--easing-celebrate",
					$value: "cubic-bezier(0.2, 0.8, 0.2, 1)",
					$type: "cubicBezier",
					$description:
						"The rise, fall and rest of the Forest winner’s portrait and ring.",
				},
				{
					name: "--easing-settle",
					$value: "cubic-bezier(0.34, 1.3, 0.64, 1)",
					$type: "cubicBezier",
					$description: "arrives with one small settle",
				},
				{
					name: "--easing-in-out",
					$value: "cubic-bezier(0.65, 0, 0.35, 1)",
					$type: "cubicBezier",
					$description: "a move from place to place",
				},
			],
		},
	],
};
