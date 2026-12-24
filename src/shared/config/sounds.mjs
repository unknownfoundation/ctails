export default {
	// The master setting multiplies each cue's own gain before it reaches the limiter.
	volumeShare: 1,
	// The compressor handles overlapping cues before their output clips.
	limiter: { thresholdDb: -10, kneeDb: 6, compressionRatio: 12 },
	// Exponential gain ramps require a positive floor.
	silenceShare: 0.0001,
	// These duration tokens supply the fallback when the stylesheet has no value.
	lengths: {
		"--sound-attack": "6ms",
		"--sound-limiter-attack": "3ms",
		"--sound-limiter-release": "120ms",
		"--sound-tap": "30ms",
		"--sound-tick": "60ms",
	},
	sounds: {
		// The family press plays a brief filtered noise at this gain.
		press: [
			{
				kind: "noise",
				length: "--sound-tick",
				bandHz: 2000,
				qualityRatio: 1,
				levelRatio: 0.11,
			},
		],
	},
};
