// The sound boundary handles browser resume refusals and keeps scheduling allowed cues.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSoundPlayer } from "../../../../src/shared/sound/build-sound-player.mjs";

const UNKNOWN_SOUND_CUE_MISSING_PATTERN = /Unknown sound cue "missing"/;

const UNKNOWN_SOUND_LAYER_KIND_PATTERN =
	/Unknown sound layer kind "whistle" in cue "press"/;

const openSoundPlayer = (test, resume, playback = {}) => {
	const toneStarts = [];
	const noiseStarts = [];
	const connections = [];
	const gainRamps = [];
	const audioParameter = () => ({
		setValueAtTime: () => undefined,
		exponentialRampToValueAtTime: () => undefined,
	});
	const limiter = {
		threshold: {},
		knee: {},
		ratio: {},
		attack: {},
		release: {},
		connect: (node) => connections.push(["limiter", node]),
	};
	const gain = {
		gain: {
			...audioParameter(),
			exponentialRampToValueAtTime: (value) => gainRamps.push(value),
		},
		connect: (node) => connections.push(["gain", node]),
		disconnect: () => connections.push(["gain", "disconnected"]),
	};
	class AudioContext {
		currentTime = 2;
		state = "suspended";
		destination = {};
		sampleRate = 16;
		resume = resume;
		createDynamicsCompressor() {
			return limiter;
		}
		createGain() {
			return gain;
		}
		createOscillator() {
			return {
				frequency: audioParameter(),
				connect: () => undefined,
				start: (at) => toneStarts.push(at),
				stop: () => undefined,
			};
		}
		createBuffer(_channels, frames) {
			return { getChannelData: () => new Float32Array(frames) };
		}
		createBufferSource() {
			return {
				connect: () => undefined,
				start: (at) => noiseStarts.push(at),
				stop: () => undefined,
			};
		}
		createBiquadFilter() {
			return { frequency: audioParameter(), Q: {}, connect: () => undefined };
		}
	}
	const browser = {
		window: { AudioContext },
		document: { documentElement: {} },
		getComputedStyle: () => ({
			getPropertyValue: playback.readVisualToken ?? (() => "10ms"),
		}),
	};
	Object.assign(globalThis, browser);
	test.after(() => {
		for (const name of Object.keys(browser))
			Reflect.deleteProperty(globalThis, name);
	});
	const warning = test.mock.method(console, "warn", () => undefined);
	const player = buildSoundPlayer(
		{
			volumeShare: 0.1,
			silenceShare: 0.001,
			limiter: { thresholdDb: -6, kneeDb: 3, compressionRatio: 4 },
			lowpassHz: 400,
			bar: [{ partialRatio: 1, levelShare: 1, lengthShare: 1 }],
			tick: [{ partialRatio: 1, levelShare: 1, lengthShare: 1 }],
			sounds: {
				press: playback.layers ?? [
					{
						kind: "tone",
						fromHz: 220,
						toHz: 220,
						levelRatio: 1,
						length: "--sound-tap",
					},
				],
			},
			...playback.settings,
		},
		() => true,
		{ drawNoise: () => 0.75, readClock: () => 1000 },
	);
	return {
		player,
		toneStarts,
		noiseStarts,
		warning,
		gain,
		limiter,
		connections,
		gainRamps,
	};
};

it("uses the family limiter and silence floor when a product supplies only its own cue settings", (test) => {
	const { player, limiter, gainRamps } = openSoundPlayer(
		test,
		() => Promise.resolve(),
		{ settings: { limiter: undefined, silenceShare: undefined } },
	);
	player.play("press");
	assert.deepEqual(
		[limiter.threshold.value, limiter.knee.value, limiter.ratio.value],
		[-10, 6, 12],
	);
	assert.equal(gainRamps.at(-1), 0.0001);
});

it("consumes an expected autoplay refusal without console output", async (test) => {
	const refusal = new Error("Audio is blocked");
	const errors = test.mock.method(console, "error", () => undefined);
	const { player, warning } = openSoundPlayer(test, () =>
		Promise.reject(refusal),
	);
	player.play("press");
	await Promise.resolve();
	assert.equal(warning.mock.callCount(), 0);
	assert.equal(errors.mock.callCount(), 0);
});

it("schedules the cue at the same time when audio can resume", async (test) => {
	const { player, toneStarts, warning } = openSoundPlayer(test, () =>
		Promise.resolve(),
	);
	player.play("press");
	assert.deepEqual(toneStarts, [2.01]);
	await Promise.resolve();
	assert.equal(warning.mock.callCount(), 0);
});

it("overlapping cues use stylesheet timing for their staggered layers", (test) => {
	const tone = {
		kind: "tone",
		fromHz: 220,
		toHz: 220,
		levelRatio: 1,
		length: "--sound-tap",
	};
	const { player, toneStarts } = openSoundPlayer(
		test,
		() => Promise.resolve(),
		{
			layers: [tone, { ...tone, after: "--sound-gap" }],
			readVisualToken: (name) =>
				({
					"--sound-tap": "125ms",
					"--sound-gap": "0.25s",
					"--sound-limiter-attack": "5ms",
					"--sound-limiter-release": "100ms",
					"--sound-strike": "10ms",
				})[name],
		},
	);
	player.play("press");
	player.play("press", 125);
	assert.deepEqual(toneStarts, [2.125, 2.375, 2.25, 2.5]);
});

it("names an unknown cue before opening the audio context", (test) => {
	const { player, connections } = openSoundPlayer(test, () =>
		Promise.resolve(),
	);
	assert.throws(
		() => player.play("missing"),
		new RegExp(UNKNOWN_SOUND_CUE_MISSING_PATTERN),
	);
	assert.deepEqual(connections, []);
});

it("names an unknown layer and its cue when it reads settings", (test) => {
	assert.throws(
		() =>
			openSoundPlayer(test, () => Promise.resolve(), {
				layers: [{ kind: "whistle" }],
			}),
		new RegExp(UNKNOWN_SOUND_LAYER_KIND_PATTERN),
	);
});

it("refuses the retired rain layer when it reads settings", (test) => {
	assert.throws(
		() =>
			openSoundPlayer(test, () => Promise.resolve(), {
				layers: [{ kind: "rain" }],
			}),
		{ message: 'Unknown sound layer kind "rain" in cue "press"' },
	);
});

it("wakes the same audio context and connects the master gain through the configured limiter", (test) => {
	const { player, connections, gain, limiter } = openSoundPlayer(test, () =>
		Promise.resolve(),
	);
	assert.deepEqual(connections, []);
	assert.equal(Object.hasOwn(player, "isAudioReady"), false);
	assert.equal(Object.hasOwn(player, "isAudioRunning"), false);
	const context = player.wake();
	assert.equal(context.state, "suspended");
	context.state = "running";
	assert.strictEqual(player.wake(), context);
	assert.equal(context.state, "running");
	assert.equal(gain.gain.value, 1);
	assert.deepEqual(
		[
			limiter.threshold.value,
			limiter.knee.value,
			limiter.ratio.value,
			limiter.attack.value,
			limiter.release.value,
		],
		[-6, 3, 4, 0.01, 0.01],
	);
	assert.deepEqual(connections, [
		["gain", limiter],
		["limiter", context.destination],
	]);
});

it("dispatches each configured noise and pitched layer of a cue", (test) => {
	const { player, noiseStarts, toneStarts } = openSoundPlayer(
		test,
		() => Promise.resolve(),
		{
			layers: [
				{
					kind: "noise",
					length: "--sound-tap",
					bandHz: 700,
					qualityRatio: 1,
					levelRatio: 1,
				},
				{
					kind: "soft",
					length: "--sound-tap",
					bandHz: 500,
					qualityRatio: 1,
					levelRatio: 1,
				},
				{ kind: "bar", pitchHz: 220, levelRatio: 1 },
				{ kind: "tick", pitchHz: 440 },
				{
					kind: "notes",
					pitchesHz: [330, 550],
					step: "--sound-tap",
					levelRatio: 1,
				},
			],
		},
	);
	player.play("press");
	assert.deepEqual(noiseStarts, [2.01, 2.01]);
	assert.deepEqual(toneStarts, [2.01, 2.01, 2.01, 2.01 + 0.01]);
});

it("silences the cues already scheduled when asked to stop and keeps the player usable", (test) => {
	const { player, connections, limiter, toneStarts } = openSoundPlayer(
		test,
		() => Promise.resolve(),
	);
	const countOutputs = (to) =>
		connections.filter(([from, node]) => from === "gain" && node === to).length;
	player.stop();
	assert.deepEqual(connections, []);
	player.play("press");
	assert.equal(countOutputs(limiter), 1);
	assert.equal(countOutputs("disconnected"), 0);
	player.stop();
	assert.equal(countOutputs("disconnected"), 1);
	assert.equal(countOutputs(limiter), 2);
	player.play("press");
	assert.equal(toneStarts.length, 2);
});
