export default {
	volume: 1,
	limiter: { threshold: -10, knee: 6, ratio: 12 },
	silence: 0.0001,
	lengths: {
		"--snd-attack": "6ms",
		"--snd-lim-attack": "3ms",
		"--snd-lim-release": "120ms",
		"--snd-tap": "30ms",
		"--snd-tick": "60ms",
	},
	sounds: {
		press: [
			{
				kind: "noise",
				length: "--snd-tick",
				band: 2000,
				quality: 1,
				level: 0.11,
			},
		],
	},
};
