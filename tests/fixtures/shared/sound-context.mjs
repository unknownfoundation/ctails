export const buildSoundContext = (disconnections = []) => {
	const parameter = () => ({
		setValueAtTime: () => undefined,
		exponentialRampToValueAtTime: () => undefined,
	});
	class AudioContext {
		currentTime = 0;
		sampleRate = 16;
		state = "running";
		destination = {};
		createDynamicsCompressor() {
			return {
				threshold: {},
				knee: {},
				ratio: {},
				attack: {},
				release: {},
				connect: () => undefined,
			};
		}
		createGain() {
			return {
				gain: parameter(),
				connect: () => undefined,
				disconnect: () => disconnections.push("gain"),
			};
		}
		createBuffer(_channels, frames) {
			return { getChannelData: () => new Float32Array(frames) };
		}
		createBufferSource() {
			return {
				connect: () => undefined,
				start: () => undefined,
				stop: () => undefined,
			};
		}
		createBiquadFilter() {
			return { frequency: parameter(), Q: {}, connect: () => undefined };
		}
	}
	return AudioContext;
};
