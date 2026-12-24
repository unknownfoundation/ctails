export default {
	// Every quiz cue plays at about a third of full gain so the cues stay quiet under reading; the soft press then lands at the family press level (0.32 × 0.34 ≈ 0.11).
	volumeShare: 0.32,
	// Partials at 2× and 3× the pitch, at 0.3 and 0.14 of the fundamental and dying in under half its length, give a bar note a soft mallet ring.
	bar: [
		{ partialRatio: 1, levelShare: 0.8, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.3, lengthShare: 0.45 },
		{ partialRatio: 3, levelShare: 0.14, lengthShare: 0.25 },
	],
	// A 0.45 fundamental with one short octave partial makes the tick a light pip, well under a bar note.
	tick: [
		{ partialRatio: 1, levelShare: 0.45, lengthShare: 1 },
		{ partialRatio: 2, levelShare: 0.15, lengthShare: 0.5 },
	],
	sounds: {
		// The choice tick at 1180 Hz sits above every note of the verdict and melody cues (highest 1046.5 Hz), so a choice never sounds like an answer.
		choose: [{ kind: "tick", pitchHz: 1180 }],
		// A short 2 kHz noise puff for a press; 0.34 × the volume 0.32 ≈ 0.11 matches the family press.
		soft: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.34,
			},
		],
		// C in octave 5 up to G in octave 5, a bright rising fifth, says right.
		right: [{ kind: "notes", pitchesHz: [523.25, 783.99] }],
		// D in octave 4 down to A in octave 3, a falling fourth well below the right-answer fifth, says not this one; the quiz plays it at 0.8 so a miss is softer than a right.
		wrong: [{ kind: "notes", pitchesHz: [293.66, 220], levelRatio: 0.8 }],
		// Expiry uses the horn cue.
		late: [{ kind: "horn" }],
		// A noise swish sweeping two octaves up (600→2400 Hz) rises with the aerostat; 1.2 because band-passed noise sounds quieter than a tone at equal gain.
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
		// C, E, G and E in octave 5, then C in octave 6, a C major arpeggio that turns once and lands an octave up, crowns a perfect score.
		summit: [
			{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99, 659.25, 1046.5] },
		],
		// The burner roars as low noise rising 300→900 Hz, below the climb's 600→2400 so a burner press never sounds like a right answer's climb; 1.25 for the narrow low band.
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
