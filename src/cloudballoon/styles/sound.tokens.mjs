export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"The playback script reads these sound lengths to time audible cues independently of visual motion.",
				},
				{
					name: "--sound-swish",
					$value: "420ms",
					$description:
						"the quiz's swish lasts 420 ms, as long as a bar note, so the climb and burner noises carry across the aerostat's move.",
				},
			],
		},
	],
};
