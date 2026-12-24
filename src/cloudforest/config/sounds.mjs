export default {
	// The master setting multiplies each cue's own gain before it reaches the limiter.
	volumeShare: 0.32,
	// The compressor handles overlapping cues before their output clips.
	limiter: { thresholdDb: -10, kneeDb: 6, compressionRatio: 12 },
	// Exponential gain ramps require a positive floor.
	silenceShare: 0.0001,
	// A changing pitch reaches its final frequency at this share of its decay.
	glideShare: 0.6,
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
	// The two reeds sound together under one envelope, holding this share of the duration before decay.
	horn: {
		levelShare: 0.45,
		holdShare: 0.8,
		reedsHz: [220, 277.18],
		wave: "triangle",
	},
	sounds: {
		// The wood cue uses the configured knock layers.
		knock: [{ kind: "knock" }],
		// The turn noise stays in a low frequency band and uses the soft burst envelope.
		turn: [
			{
				kind: "soft",
				length: "--sound-tick",
				bandHz: 650,
				qualityRatio: 0.9,
				levelRatio: 0.62,
			},
		],
		// The rising pair of notes marks a right verdict.
		right: [{ kind: "notes", pitchesHz: [523.25, 783.99] }],
		// The descending pair of notes marks a wrong verdict.
		wrong: [{ kind: "notes", pitchesHz: [293.66, 220] }],
		// The minute warning rises across the three pitches with the gap token between notes.
		sig60: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		// The half-minute warning shares the minute warning's pitches and spacing.
		sig30: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		// The ten-second warning shares the other warning pitches and spacing.
		sig10: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		// The dealt card uses the deal's configured taper.
		deal: [{ kind: "deal" }],
		// The card pick tick has a lower pitch than the choice tick.
		pick: [{ kind: "tick", pitchHz: 660 }],
		// The selection tick has this pitch.
		choose: [{ kind: "tick", pitchHz: 1180 }],
		// The second tick follows one tick duration later at a lower pitch.
		change: [
			{ kind: "tick", pitchHz: 1180 },
			{ kind: "tick", pitchHz: 880, after: "--sound-tick" },
		],
		// The two rising notes mark confirmation at their given gain.
		confirm: [{ kind: "notes", pitchesHz: [659.25, 880], levelRatio: 0.8 }],
		// The wood knock is followed by a low bar tone after the note interval.
		pass: [
			{ kind: "knock" },
			{ kind: "bar", pitchHz: 392, levelRatio: 0.7, after: "--sound-note" },
		],
		// The pause cue falls from the first pitch to the second.
		pause: [{ kind: "notes", pitchesHz: [523.25, 392], levelRatio: 0.7 }],
		// The resume cue reverses the pause pitches.
		resume: [{ kind: "notes", pitchesHz: [392, 523.25], levelRatio: 0.7 }],
		// The sheet opens with a brief filtered noise burst.
		sheet: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.34,
			},
		],
		// The suit choice sounds a bar tone at this pitch.
		suit: [{ kind: "bar", pitchHz: 783.99 }],
		// The won deal rises through these three pitches.
		dealwon: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99] }],
		// The climb cue rises across these notes.
		climb: [{ kind: "notes", pitchesHz: [523.25, 659.25], levelRatio: 0.9 }],
		// Two noise sweeps run along the card motion, with the second delayed by the tap token.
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
		// The rising noise sweep and delayed bar tone follow the flip.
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
		// The count sounds a tick at this pitch.
		count: [{ kind: "tick", pitchHz: 880 }],
		// Expiry uses the horn cue.
		late: [{ kind: "horn" }],
		// The creature's tone rises across this frequency interval.
		critter: [
			{
				kind: "tone",
				fromHz: 880,
				toHz: 1320,
				levelRatio: 0.5,
				length: "--sound-ping",
			},
		],
		// The winning notes rise through these pitches.
		win: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99, 1046.5] }],
		// The lantern has a registered cue with no layers.
		lantern: [],
	},
};
