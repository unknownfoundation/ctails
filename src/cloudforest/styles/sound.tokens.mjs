export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"sound: the envelopes of the page's tones (not motion; read by board.js)",
				},
				{
					name: "--sound-strike",
					$value: "3ms",
					$type: "duration",
				},
				{
					name: "--sound-click",
					$value: "12ms",
					$type: "duration",
				},
				{
					name: "--sound-tick",
					$value: "60ms",
					$type: "duration",
				},
				{
					name: "--sound-note",
					$value: "140ms",
					$type: "duration",
				},
				{
					name: "--sound-limiter-attack",
					$value: "3ms",
					$type: "duration",
				},
				{
					name: "--sound-limiter-release",
					$value: "120ms",
					$type: "duration",
				},
				{
					name: "--sound-horn",
					$value: "420ms",
					$type: "duration",
					$description: "the horn when an answer's time is up",
				},
				{
					name: "--sound-attack",
					$value: "6ms",
					$type: "duration",
				},
				{
					name: "--sound-soft",
					$value: "10ms",
					$type: "duration",
				},
				{
					name: "--sound-knock",
					$value: "160ms",
					$type: "duration",
				},
				{
					name: "--sound-tap",
					$value: "30ms",
					$type: "duration",
				},
				{
					name: "--sound-gap",
					$value: "170ms",
					$type: "duration",
				},
				{
					name: "--sound-bar",
					$value: "420ms",
					$type: "duration",
				},
				{
					name: "--sound-ping",
					$value: "90ms",
					$type: "duration",
				},
				{
					name: "--sound-swish",
					$value: "200ms",
					$type: "duration",
				},
			],
		},
	],
};
