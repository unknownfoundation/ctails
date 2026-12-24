export default {
	$description:
		"The family's shared scale: the steps of space, type, radius and motion every world draws with.\n   A world links this file before its own tokens and names its own tokens from these steps; it adds no step of its\n   own. Colour is not here: each world's palette is its own (docs/family/manner.md).",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--q-compact",
					$value: "(max-width: 24rem)",
					$description:
						"Width limit for controls to fit on the narrowest screens.",
				},
				{
					name: "--q-phone",
					$value: "(max-width: 40rem)",
					$description: "Width limit for compact navigation and windows.",
				},
				{
					name: "--q-under-tablet",
					$value: "(max-width: 47.99rem)",
					$description: "Widths below the tablet layout.",
				},
				{
					name: "--q-tablet",
					$value: "(min-width: 48rem)",
					$description: "Width where the tablet spacing applies.",
				},
				{
					name: "--q-under-desktop",
					$value: "(max-width: 63.99rem)",
					$description: "Width limit for the layout below desktop.",
				},
				{
					name: "--q-small-screen",
					$value: "(min-width: 40rem)",
					$description: "Width where small-screen controls gain room.",
				},
				{
					$comment: "space: eight steps",
				},
				{
					name: "--s-1",
					$value: "0.25rem",
					$type: "dimension",
					$description: "4",
				},
				{
					name: "--s-2",
					$value: "0.5rem",
					$type: "dimension",
					$description: "8",
				},
				{
					name: "--s-3",
					$value: "0.75rem",
					$type: "dimension",
					$description: "12",
				},
				{
					name: "--s-4",
					$value: "1rem",
					$type: "dimension",
					$description: "16",
				},
				{
					name: "--s-5",
					$value: "1.5rem",
					$type: "dimension",
					$description: "24",
				},
				{
					name: "--s-6",
					$value: "2rem",
					$type: "dimension",
					$description: "32",
				},
				{
					name: "--s-7",
					$value: "3rem",
					$type: "dimension",
					$description: "48",
				},
				{
					name: "--s-8",
					$value: "4rem",
					$type: "dimension",
					$description: "64",
				},
				{
					$comment:
						"type: seven steps, none a near-twin of its neighbour; nothing a reader reads is under --t-1",
				},
				{
					name: "--t-1",
					$value: "1rem",
					$type: "dimension",
					$description: "16  text, labels, badges",
				},
				{
					name: "--t-2",
					$value: "1.125rem",
					$type: "dimension",
					$description: "18  lead text, a choice, a row's name",
				},
				{
					name: "--t-3",
					$value: "1.375rem",
					$type: "dimension",
					$description: "22  a small heading",
				},
				{
					name: "--t-4",
					$value: "1.75rem",
					$type: "dimension",
					$description: "28  a heading",
				},
				{
					name: "--t-5",
					$value: "2.25rem",
					$type: "dimension",
					$description: "36  a question, a section's name",
				},
				{
					name: "--t-6",
					$value: "3rem",
					$type: "dimension",
					$description: "48  a page's name on a phone, a large figure",
				},
				{
					name: "--t-7",
					$value: "4rem",
					$type: "dimension",
					$description: "64  a page's name on a desktop",
				},
				{
					name: "--lh-text",
					$value: "1.5",
					$type: "number",
				},
				{
					name: "--lh-tight",
					$value: "1.15",
					$type: "number",
				},
				{
					name: "--lh-wrap",
					$value: "1.25",
					$type: "number",
					$description:
						"text that wraps: the lowest line box at which a selection of one line does not run over the next",
				},
				{
					name: "--lh-inline-link",
					$value: "1.9",
					$type: "number",
					$description:
						"Room for every line of an inline link to keep its selection and focus paint",
				},
				{
					name: "--text-w",
					$value: "400",
					$type: "number",
					$description: "Regular weight in the reading face",
				},
				{
					name: "--label-w",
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
					name: "--r-1",
					$value: "0.5rem",
					$type: "dimension",
					$description: "8  a badge, a field",
				},
				{
					name: "--r-2",
					$value: "0.875rem",
					$type: "dimension",
					$description: "14  a button, a row, a choice",
				},
				{
					name: "--r-3",
					$value: "1.375rem",
					$type: "dimension",
					$description: "22  a card, a panel, a sheet",
				},
				{
					name: "--r-4",
					$value: "2.25rem",
					$type: "dimension",
					$description: "36  a plate, a hero",
				},
				{
					name: "--r-round",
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
						"motion: two tempos for interface and world motion.\n     The interface answers fast (d-1 to d-3): a person never waits for a control.\n     The world moves slowly enough to be watched (d-4 to d-7), over a distance the eye can follow: a sun that is\n     already down and sinks a little more, or a card that is simply there, is a defect.",
				},
				{
					name: "--d-1",
					$value: "120ms",
					$type: "duration",
					$description: "a press",
				},
				{
					name: "--d-2",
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
					name: "--d-3",
					$value: "320ms",
					$type: "duration",
					$description: "a panel, a sheet or a row opening",
				},
				{
					name: "--d-4",
					$value: "600ms",
					$type: "duration",
					$description:
						"a thing of the world arriving or turning: a card landing, a verdict",
				},
				{
					name: "--d-5",
					$value: "900ms",
					$type: "duration",
					$description:
						"a move one follows across the screen: a card thrown, an aerostat climbing a layer",
				},
				{
					name: "--d-6",
					$value: "1400ms",
					$type: "duration",
					$description:
						"a scene changing: the sky turning, counts filling, a hand dealt card by card",
				},
				{
					name: "--d-7",
					$value: "2400ms",
					$type: "duration",
					$description:
						"a world's entrance, the longest: its main object travels at least its own height",
				},
				{
					name: "--d-stagger",
					$value: "calc(var(--d-1) / 2)",
					$description:
						"separates the seats and fireflies as they arrive in sequence",
				},
				{
					name: "--d-snap",
					$value: "0ms",
					$type: "duration",
					$description:
						"an interface specimen that shows an instantaneous change",
				},
				{
					name: "--d-millisecond",
					$value: "1ms",
					$type: "duration",
					$description:
						"converts the quiz clock's remaining milliseconds into a bar transition",
				},
				{
					name: "--e-linear",
					$value: "linear",
					$description: "constant progress for the quiz clock and turning sun",
				},
				{
					name: "--e-step-end",
					$value: "step-end",
					$description:
						"switches from one animation state to the next without fading",
				},
				{
					name: "--e-out",
					$value: "cubic-bezier(0.16, 1, 0.3, 1)",
					$type: "cubicBezier",
					$description: "arrives and eases to rest",
				},
				{
					name: "--e-celebrate",
					$value: "cubic-bezier(0.2, 0.8, 0.2, 1)",
					$type: "cubicBezier",
					$description:
						"The rise, fall and rest of the Forest winner’s portrait and ring.",
				},
				{
					name: "--e-settle",
					$value: "cubic-bezier(0.34, 1.3, 0.64, 1)",
					$type: "cubicBezier",
					$description: "arrives with one small settle",
				},
				{
					name: "--e-in-out",
					$value: "cubic-bezier(0.65, 0, 0.35, 1)",
					$type: "cubicBezier",
					$description: "a move from place to place",
				},
			],
		},
	],
};
