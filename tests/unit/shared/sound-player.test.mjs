// The sound boundary handles browser resume refusals and keeps scheduling allowed cues.
import assert from "node:assert/strict";
import { it } from "node:test";
import { createSoundPlayer } from "../../../src/shared/sound/sound-player.mjs";

function openSoundPlayer(test, resume) {
	const toneStarts = [];
	const audioParameter = () => ({
		setValueAtTime() {},
		exponentialRampToValueAtTime() {},
	});
	class AudioContext {
		currentTime = 2;
		state = "suspended";
		destination = {};
		resume = resume;
		createDynamicsCompressor() {
			return {
				threshold: {},
				knee: {},
				ratio: {},
				attack: {},
				release: {},
				connect() {},
			};
		}
		createGain() {
			return { gain: audioParameter(), connect() {} };
		}
		createOscillator() {
			return {
				frequency: audioParameter(),
				connect() {},
				start: (at) => toneStarts.push(at),
				stop() {},
			};
		}
	}
	const browser = {
		window: { AudioContext },
		document: { documentElement: {} },
		getComputedStyle: () => ({ getPropertyValue: () => "10ms" }),
	};
	Object.assign(globalThis, browser);
	test.after(() => {
		for (const name of Object.keys(browser))
			Reflect.deleteProperty(globalThis, name);
	});
	const warning = test.mock.method(console, "warn", () => {});
	const player = createSoundPlayer(
		{
			volume: 0.1,
			silence: 0.001,
			limiter: { threshold: -6, knee: 3, ratio: 4 },
			sounds: {
				press: [
					{ kind: "tone", from: 220, to: 220, level: 1, length: "--snd-tap" },
				],
			},
		},
		() => true,
	);
	return { player, toneStarts, warning };
}

it("reports a refused resume once and preserves the browser's reason", async (test) => {
	const refusal = new Error("Audio is blocked");
	const { player, warning } = openSoundPlayer(test, () =>
		Promise.reject(refusal),
	);
	player.play("press");
	await Promise.resolve();
	assert.deepEqual(
		warning.mock.calls.map(({ arguments: args }) => args),
		[["Audio resume failed", refusal]],
	);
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
