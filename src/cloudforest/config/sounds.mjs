// Each sound value is settled by listening; the reasons that follow are the constraints a listener cannot hear.
export default {
	volumeShare: 0.32,
	// The compressor handles overlapping cues before their output clips.
	limiter: { thresholdDb: -10, kneeDb: 6, compressionRatio: 12 },
	// Exponential gain ramps require a positive floor.
	silenceShare: 0.0001,
	glideShare: 0.6,
	bar: [
		{ partialRatio: 1, levelShare: 0.8, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.3, lengthShare: 0.45 },
		{ partialRatio: 3, levelShare: 0.14, lengthShare: 0.25 },
	],
	tick: [
		{ partialRatio: 1, levelShare: 0.45, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.15, lengthShare: 0.5 },
	],
	// The two falling body tones and filtered click play together as the knock on wood.
	knock: {
		body: [
			{ fromHz: 520, toHz: 260, levelShare: 1 },
			{ fromHz: 260, toHz: 180, levelShare: 0.6 },
		],
		click: { bandHz: 3200, qualityRatio: 2, levelShare: 0.5 },
	},
	// The soft burst loses its high frequencies at this cutoff to avoid a hiss.
	lowpassHz: 1200,
	// Successive cards in one deal become lower and quieter down to a floor so a long deal does not hammer.
	deal: {
		lengthShare: 0.5,
		bandHz: 560,
		qualityRatio: 0.9,
		levelShare: 0.72,
		lowerShare: 0.97,
		quieterShare: 0.95,
		quietestShare: 0.5,
	},
	horn: {
		levelShare: 0.45,
		holdShare: 0.8,
		reedsHz: [220, 277.18],
		wave: "triangle",
	},
	sounds: {
		knock: [{ kind: "knock" }],
		turn: [
			{
				kind: "soft",
				length: "--sound-tick",
				bandHz: 650,
				qualityRatio: 0.9,
				levelRatio: 0.62,
			},
		],
		right: [{ kind: "notes", pitchesHz: [523.25, 783.99] }],
		wrong: [{ kind: "notes", pitchesHz: [293.66, 220] }],
		sig60: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		sig30: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		sig10: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		deal: [{ kind: "deal" }],
		pick: [{ kind: "tick", pitchHz: 660 }],
		choose: [{ kind: "tick", pitchHz: 1180 }],
		change: [
			{ kind: "tick", pitchHz: 1180 },
			{ kind: "tick", pitchHz: 880, after: "--sound-tick" },
		],
		confirm: [{ kind: "notes", pitchesHz: [659.25, 880], levelRatio: 0.8 }],
		pass: [
			{ kind: "knock" },
			{ kind: "bar", pitchHz: 392, levelRatio: 0.7, after: "--sound-note" },
		],
		pause: [{ kind: "notes", pitchesHz: [523.25, 392], levelRatio: 0.7 }],
		resume: [{ kind: "notes", pitchesHz: [392, 523.25], levelRatio: 0.7 }],
		sheet: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.34,
			},
		],
		suit: [{ kind: "bar", pitchHz: 783.99 }],
		dealwon: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99] }],
		climb: [{ kind: "notes", pitchesHz: [523.25, 659.25], levelRatio: 0.9 }],
		riffle: [
			{
				kind: "noise",
				length: "--sound-swish",
				bandHz: 2400,
				sweepToHz: 4200,
				qualityRatio: 0.8,
				levelRatio: 0.4,
			},
			{
				kind: "noise",
				length: "--sound-swish",
				after: "--sound-tap",
				bandHz: 1800,
				sweepToHz: 3600,
				qualityRatio: 0.8,
				levelRatio: 0.3,
			},
		],
		flip: [
			{
				kind: "noise",
				length: "--sound-swish",
				bandHz: 900,
				qualityRatio: 1,
				levelRatio: 0.6,
				sweepToHz: 3200,
			},
			{ kind: "bar", pitchHz: 698.46, levelRatio: 0.6, after: "--sound-note" },
		],
		count: [{ kind: "tick", pitchHz: 880 }],
		late: [{ kind: "horn" }],
		critter: [
			{
				kind: "tone",
				fromHz: 880,
				toHz: 1320,
				levelRatio: 0.5,
				length: "--sound-ping",
			},
		],
		win: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99, 1046.5] }],
		// The lantern has a registered cue with no layers.
		lantern: [],
	},
};
