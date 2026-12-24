export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "the timer for an answer: the clock's tick",
				},
				{
					name: "--clock-tick",
					$value: "1s",
				},
				{
					$comment:
						"The playback script reads these sound lengths to time audible cues independently of visual motion.",
				},
				{
					name: "--sound-strike",
					$value: "3ms",
				},
				{
					name: "--sound-attack",
					$value: "6ms",
				},
				{
					name: "--sound-tap",
					$value: "30ms",
				},
				{
					name: "--sound-tick",
					$value: "60ms",
				},
				{
					name: "--sound-note",
					$value: "140ms",
				},
				{
					name: "--sound-swish",
					$value: "420ms",
				},
				{
					name: "--sound-horn",
					$value: "420ms",
					$description:
						"the horn when the quiz's time is up, Cloud Forest's number for number",
				},
				{
					name: "--sound-soft",
					$value: "10ms",
				},
				{
					name: "--sound-bar",
					$value: "420ms",
				},
				{
					name: "--sound-limiter-attack",
					$value: "3ms",
				},
				{
					name: "--sound-limiter-release",
					$value: "120ms",
				},
			],
		},
	],
};
