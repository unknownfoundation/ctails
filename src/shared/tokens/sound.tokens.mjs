export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					name: "--sound-strike",
					$value: "3ms",
					$type: "duration",
					$description:
						"A short strike gives a bar or tick a definite contact without a discontinuity.",
				},
				{
					name: "--sound-attack",
					$value: "6ms",
					$type: "duration",
					$description:
						"noise layers ramp in over 6 ms, twice a struck tone's 3 ms, so a swish starts without a click.",
				},
				{
					name: "--sound-tap",
					$value: "30ms",
					$type: "duration",
					$description:
						"a 30 ms lead before each cue and tail after each tone, so scheduling never clips a start and a tone stops only after its fade.",
				},
				{
					name: "--sound-tick",
					$value: "60ms",
					$type: "duration",
					$description:
						"a 60 ms tick, the length of every tick and of the press, turn and sheet puffs, short enough to read as one tap.",
				},
				{
					name: "--sound-note",
					$value: "140ms",
					$type: "duration",
					$description:
						"each note of a cue starts 140 ms after the last, so a two-note cue is heard as two notes and is over in under half a second.",
				},
				{
					name: "--sound-horn",
					$value: "420ms",
					$type: "duration",
					$description: "a 420 ms horn, long enough to tell from a tick.",
				},
				{
					name: "--sound-soft",
					$value: "10ms",
					$type: "duration",
					$description:
						"soft bursts and the horn ramp in over 10 ms so their onset is a breath, not a click or hiss.",
				},
				{
					name: "--sound-bar",
					$value: "420ms",
					$type: "duration",
					$description:
						"A bar rings well after the strike, apart from the brief ticks.",
				},
				{
					name: "--sound-limiter-attack",
					$value: "3ms",
					$type: "duration",
					$description:
						"The limiter catches overlapping cue peaks promptly and releases slowly enough to avoid audible pumping.",
				},
				{ name: "--sound-limiter-release", $value: "120ms", $type: "duration" },
			],
		},
	],
};
