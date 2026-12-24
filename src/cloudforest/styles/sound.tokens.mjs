export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "Forest playback envelopes and lengths",
				},
				{
					name: "--sound-click",
					$value: "12ms",
					$type: "duration",
					$description:
						"a 12 ms click gives the knock's contact, then the falling body tones decay over 160 ms.",
				},
				{
					name: "--sound-knock",
					$value: "160ms",
					$type: "duration",
				},
				{
					name: "--sound-gap",
					$value: "170ms",
					$type: "duration",
					$description:
						"the 30-second warning's notes come 170 ms apart, slower than the 140 ms step of the other cues, so the warning sounds unhurried and apart from a verdict.",
				},
				{
					name: "--sound-ping",
					$value: "90ms",
					$type: "duration",
					$description:
						"the critter's chirp lasts 90 ms, shorter than a note, so it marks the critter without sounding like a cue of play.",
				},
				{
					name: "--sound-swish",
					$value: "200ms",
					$type: "duration",
					$description:
						"the Forest swish is a quick 200 ms, a card's brush, riffle or flip, half the quiz's aerostat swish.",
				},
			],
		},
	],
};
