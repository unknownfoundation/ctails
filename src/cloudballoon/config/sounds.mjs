export default {
	volume: 0.32,
	limiter: { threshold: -10, knee: 6, ratio: 12 },
	silence: 0.0001,
	bar: [
		{ partial: 1, level: 0.8, length: 1 },
		{ partial: 2, level: 0.3, length: 0.45 },
		{ partial: 3, level: 0.14, length: 0.25 },
	],
	tick: [
		{ partial: 1, level: 0.45, length: 1 },
		{ partial: 2, level: 0.15, length: 0.5 },
	],
	horn: {
		level: 0.45,
		hold: 0.8,
		reeds: [220, 277.18],
		wave: "triangle",
	},
	sounds: {
		choose: [{ kind: "tick", pitch: 1180 }],
		soft: [
			{
				kind: "noise",
				length: "--snd-tick",
				band: 2000,
				quality: 1,
				level: 0.34,
			},
		],
		right: [{ kind: "notes", pitches: [523.25, 783.99] }],
		wrong: [{ kind: "notes", pitches: [293.66, 220], level: 0.8 }],
		late: [{ kind: "horn" }],
		climb: [
			{
				kind: "noise",
				length: "--snd-swish",
				band: 600,
				quality: 1,
				level: 1.2,
				sweepTo: 2400,
			},
		],
		summit: [
			{ kind: "notes", pitches: [523.25, 659.25, 783.99, 659.25, 1046.5] },
		],
		puff: [
			{
				kind: "noise",
				length: "--snd-swish",
				band: 300,
				quality: 1,
				level: 1.25,
				sweepTo: 900,
			},
		],
	},
};
