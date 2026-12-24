export default {
	// The master setting multiplies each cue's own gain before it reaches the limiter.
	volumeShare: 1,
	// Cues summing above −10 dBFS are pressed 12:1 through a 6 dB soft knee, so a chord over a swish stays under clipping without an audible clamp.
	limiter: { thresholdDb: -10, kneeDb: 6, compressionRatio: 12 },
	// An exponential ramp cannot reach zero; 0.0001 (−80 dB) is below hearing, so a cue starts and ends in silence without a click.
	silenceShare: 0.0001,
	sounds: {
		// The family bar's press is a 2 kHz puff at 0.11, a confirmation quieter than any product cue; the quiz and game puffs are tuned to match it.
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
