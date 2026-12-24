export default {
	// Every game cue plays at about a third of full gain so a long table session stays quiet; the sheet puff then lands at the family press level (0.32 × 0.34 ≈ 0.11).
	volumeShare: 0.32,
	// A gliding tone reaches its end pitch at 60% of its decay, so the knock thuds downward and the critter chirp rises, then both ring at the end pitch.
	glideShare: 0.6,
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
	// Two tones falling 520→260 and 260→180 Hz give a hollow wooden thud, and a 3.2 kHz click at half level adds the knuckle's contact.
	knock: {
		body: [
			{ fromHz: 520, toHz: 260, levelShare: 1 },
			{ fromHz: 260, toHz: 180, levelShare: 0.6 },
		],
		click: { bandHz: 3200, qualityRatio: 2, levelShare: 0.5 },
	},
	// Cutting the soft bursts above 1.2 kHz keeps the deal and turn sounds a papery brush, not a hiss.
	lowpassHz: 1200,
	// Each card of a deal is a 100 ms brush (half a swish) at 560 Hz; each next card in one deal is 3% lower and 5% quieter, never under half, so a long deal does not hammer.
	deal: {
		lengthShare: 0.5,
		bandHz: 560,
		qualityRatio: 0.9,
		levelShare: 0.72,
		lowerShare: 0.97,
		quieterShare: 0.95,
		quietestShare: 0.5,
	},
	sounds: {
		knock: [{ kind: "knock" }],
		// A soft 650 Hz brush as a card opens to its question, a touch brighter than the 560 Hz deal brush so opening and dealing sound apart.
		turn: [
			{
				kind: "soft",
				length: "--sound-tick",
				bandHz: 650,
				qualityRatio: 0.9,
				levelRatio: 0.62,
			},
		],
		// C in octave 5 up to G in octave 5, a bright rising fifth, says right.
		right: [{ kind: "notes", pitchesHz: [523.25, 783.99] }],
		// D in octave 4 down to A in octave 3, a falling fourth well below the right-answer fifth, says not this one.
		wrong: [{ kind: "notes", pitchesHz: [293.66, 220] }],
		// A in octave 4, C sharp in octave 5 and E in octave 5, an A major arpeggio on the longer gap, warns at 30 s in a key apart from the C major verdict and win notes.
		sig30: [
			{ kind: "notes", pitchesHz: [440, 554.37, 659.25], step: "--sound-gap" },
		],
		deal: [{ kind: "deal" }],
		// Picking a card ticks at 660 Hz, under the 1180 Hz choice tick, so picking a card and choosing an answer sound apart.
		pick: [{ kind: "tick", pitchHz: 660 }],
		// The choice tick at 1180 Hz sits above every note of the verdict and melody cues (highest 1046.5 Hz), so a choice never sounds like an answer.
		choose: [{ kind: "tick", pitchHz: 1180 }],
		// The choice tick then a lower 880 Hz tick, a falling pair, says the choice changed.
		change: [
			{ kind: "tick", pitchHz: 1180 },
			{ kind: "tick", pitchHz: 880, after: "--sound-tick" },
		],
		// E in octave 5 up to A in octave 5, a rising fourth at 0.8, confirms an answer more quietly than the right-answer fifth.
		confirm: [{ kind: "notes", pitchesHz: [659.25, 880], levelRatio: 0.8 }],
		// A knock, then a soft G in octave 4 bar note at 0.7: the turn passes.
		pass: [
			{ kind: "knock" },
			{ kind: "bar", pitchHz: 392, levelRatio: 0.7, after: "--sound-note" },
		],
		// C in octave 5 down to G in octave 4 pauses and G in octave 4 up to C in octave 5 resumes, one interval mirrored so the pair reads as off and on; 0.7 keeps them under the verdict notes.
		pause: [{ kind: "notes", pitchesHz: [523.25, 392], levelRatio: 0.7 }],
		resume: [{ kind: "notes", pitchesHz: [392, 523.25], levelRatio: 0.7 }],
		// A short 2 kHz noise puff for a press; 0.34 × the volume 0.32 ≈ 0.11 matches the family press.
		sheet: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.34,
			},
		],
		// One G in octave 5 bar note confirms a named suit.
		suit: [{ kind: "bar", pitchHz: 783.99 }],
		// C, E and G in octave 5, a rising major triad, for a won deal, one note short of the win's four.
		dealwon: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99] }],
		// C in octave 5 to E in octave 5 at 0.9, the first two steps of the win's arpeggio, marks a rung climbed.
		climb: [{ kind: "notes", pitchesHz: [523.25, 659.25], levelRatio: 0.9 }],
		// Two upward noise sweeps (2.4→4.2 kHz, then 1.8→3.6 kHz a tap later and quieter) overlap as the riffle of a shuffled deck.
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
		// A swoosh rising 900 Hz→3.2 kHz, then a soft F in octave 5 bar note, as a card flips over (a Flash card turning face down, the gathered pile in a shuffle).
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
		// An 880 Hz tick for each count (the last ten seconds, the shuffle's count), under the choice tick so a count never sounds like a press.
		count: [{ kind: "tick", pitchHz: 880 }],
		late: [{ kind: "horn" }],
		// A short chirp gliding up a fifth (880→1320 Hz) at half level when a critter moves.
		critter: [
			{
				kind: "tone",
				fromHz: 880,
				toHz: 1320,
				levelRatio: 0.5,
				length: "--sound-ping",
			},
		],
		// C, E and G in octave 5, then C in octave 6, the C major arpeggio up to the octave and the longest rising cue, for the winner.
		win: [{ kind: "notes", pitchesHz: [523.25, 659.25, 783.99, 1046.5] }],
		// The lantern has a registered cue with no layers.
		lantern: [],
	},
};
