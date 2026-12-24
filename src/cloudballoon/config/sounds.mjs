export default {
	// The master setting multiplies each cue's own gain before it reaches the limiter.
	volumeShare: 0.32,
	// The compressor handles overlapping cues before their output clips.
	limiter: { thresholdDb: -10, kneeDb: 6, compressionRatio: 12 },
	// Exponential gain ramps require a positive floor.
	silenceShare: 0.0001,
	// The harmonics above the first pitch use progressively less gain and shorter decays.
	bar: [
		{ partialRatio: 1, levelShare: 0.8, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.3, lengthShare: 0.45 },
		{ partialRatio: 3, levelShare: 0.14, lengthShare: 0.25 },
	],
	// The second harmonic is quieter and shorter than the first, shaping the choice tick.
	tick: [
		{ partialRatio: 1, levelShare: 0.45, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.15, lengthShare: 0.5 },
	],
	// The two reeds sound together under one envelope, holding this share of the duration before decay.
	horn: {
		levelShare: 0.45,
		holdShare: 0.8,
		reedsHz: [220, 277.18],
		wave: "triangle",
	},
	sounds: {
		// The selection tick has this pitch.
		choose: [{ kind: "tick", pitchHz: 1180 }],
		// The soft noise sits in this frequency band at the selected gain.
		soft: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.34,
			},
		],
		// The rising pair of notes marks a right verdict.
		right: [{ kind: "notes", pitchesHz: [523.25, 783.99] }],
		// The descending pair of notes marks a wrong verdict.
		wrong: [{ kind: "notes", pitchesHz: [293.66, 220], levelRatio: 0.8 }],
		// Expiry uses the horn cue.
		late: [{ kind: "horn" }],
		// The climb noise rises across this frequency sweep.
		climb: [
			{
				kind: "noise",
				length: "--sound-swish",
				bandHz: 600,
				qualityRatio: 1,
				levelRatio: 1.2,
				sweepToHz: 2400,
			},
		],
		// The ending melody rises, returns to the middle note and finishes an octave above its first pitch.
		summit: [
			{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99, 659.25, 1046.5] },
		],
		// The burner noise sweeps from the lower band to its finishing frequency.
		puff: [
			{
				kind: "noise",
				length: "--sound-swish",
				bandHz: 300,
				qualityRatio: 1,
				levelRatio: 1.25,
				sweepToHz: 900,
			},
		],
	},
};
