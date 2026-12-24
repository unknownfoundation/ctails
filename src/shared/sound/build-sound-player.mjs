// Every sound passes through the same gain and limiter so overlapping sounds do not clip.
import {
	buildSoundSynthesis,
	SOUND_STRIKE,
	SOUND_TAP,
} from "./sound-synthesis.mjs";
import { MILLISECONDS_PER_SECOND } from "../consts/time.mjs";

const SOUND_LIMITER_ATTACK = "--sound-limiter-attack";
const SOUND_LIMITER_RELEASE = "--sound-limiter-release";

const buildSoundLayers = (
	{
		startTone,
		startNoise,
		startSoftBurst,
		startBar,
		startTick,
		startNotes,
		startKnock,
		startDeal,
		startRain,
		startHorn,
	},
	calculateDurationSeconds,
	volume,
) => {
	return {
		tone: (context, time, layer) => {
			return startTone(context, time, {
				from: layer.fromHz,
				to: layer.toHz,
				peak: volume * layer.levelRatio,
				decay: calculateDurationSeconds(layer.length),
				attack: calculateDurationSeconds(SOUND_STRIKE),
			});
		},
		noise: (context, time, layer) => {
			return startNoise(context, time, {
				duration: calculateDurationSeconds(layer.length),
				frequency: layer.bandHz,
				quality: layer.qualityRatio,
				peak: volume * layer.levelRatio,
				sweepTo: layer.sweepToHz,
			});
		},
		soft: (context, time, layer) => {
			return startSoftBurst(context, time, {
				duration: calculateDurationSeconds(layer.length),
				frequency: layer.bandHz,
				quality: layer.qualityRatio,
				peak: volume * layer.levelRatio,
			});
		},
		bar: (context, time, layer) => {
			return startBar(context, time, {
				frequency: layer.pitchHz,
				level: layer.levelRatio,
			});
		},
		tick: (context, time, layer) => {
			return startTick(context, time, layer.pitchHz);
		},
		notes: (context, time, layer) => {
			return startNotes(context, time, {
				frequencies: layer.pitchesHz,
				level: layer.levelRatio,
				step: layer.step,
			});
		},
		knock: startKnock,
		deal: startDeal,
		rain: startRain,
		horn: startHorn,
	};
};

export const buildSoundPlayer = (settings, isSoundOn, synthesisInputs) => {
	const root = document.documentElement;
	const { volumeShare: volume, sounds = {} } = settings;
	const lengths = settings.lengths || {};
	let audioContext = null,
		limiter = null,
		masterGain = null;
	const readSoundToken = (name) => {
		return (
			getComputedStyle(root).getPropertyValue(name).trim() ||
			lengths[name] ||
			""
		);
	};

	const readDurationMilliseconds = (name) => {
		const duration = readSoundToken(name);

		return duration.endsWith("ms")
			? parseFloat(duration)
			: parseFloat(duration) * MILLISECONDS_PER_SECOND;
	};

	const calculateDurationSeconds = (name) => {
		return readDurationMilliseconds(name) / MILLISECONDS_PER_SECOND;
	};

	const synthesis = buildSoundSynthesis(
		settings,
		calculateDurationSeconds,
		() => masterGain,
		synthesisInputs,
	);
	const scheduleLayerByKind = buildSoundLayers(
		synthesis,
		calculateDurationSeconds,
		volume,
	);

	for (const [cue, layers] of Object.entries(sounds)) {
		for (const { kind } of layers) {
			if (!Object.hasOwn(scheduleLayerByKind, kind))
				throw new Error(`Unknown sound layer kind "${kind}" in cue "${cue}"`);
		}
	}

	const buildMasterGain = () => {
		const gain = audioContext.createGain();
		gain.gain.value = 1;
		gain.connect(limiter);
		return gain;
	};

	const resolveAudioContext = () => {
		const AudioContext = window.AudioContext || window.webkitAudioContext;

		if (!AudioContext) return null;
		if (!audioContext) {
			audioContext = new AudioContext();
			limiter = audioContext.createDynamicsCompressor();
			limiter.threshold.value = settings.limiter.thresholdDb;
			limiter.knee.value = settings.limiter.kneeDb;
			limiter.ratio.value = settings.limiter.compressionRatio;
			limiter.attack.value = calculateDurationSeconds(SOUND_LIMITER_ATTACK);
			limiter.release.value = calculateDurationSeconds(SOUND_LIMITER_RELEASE);
			masterGain = buildMasterGain();
			limiter.connect(audioContext.destination);
		}
		if (audioContext.state === "suspended") {
			audioContext.resume().catch((error) => {
				// biome-ignore lint/suspicious/noConsole: AudioContext resume failure explains why a selected cue is silent.
				console.warn("Audio resume failed", error);
			});
		}

		return audioContext;
	};
	// Cues sit on the audio clock ahead of their time; cutting their chain from the limiter silences those not yet heard.
	const stopScheduledCues = () => {
		if (!masterGain) return;
		masterGain.disconnect();
		masterGain = buildMasterGain();
	};
	// `after` (ms) lets a sound be laid along a motion, as the deal'layer flicks are along its cards
	const startSoundCue = (name, after) => {
		if (!Object.hasOwn(sounds, name))
			throw new Error(`Unknown sound cue "${name}"`);
		if (!isSoundOn()) return;

		const context = resolveAudioContext();
		if (!context) return;

		const layers = sounds[name];

		const time =
			context.currentTime +
			calculateDurationSeconds(SOUND_TAP) +
			(after || 0) / MILLISECONDS_PER_SECOND;

		for (const layer of layers)
			scheduleLayerByKind[layer.kind](
				context,
				layer.after ? time + calculateDurationSeconds(layer.after) : time,
				layer,
			);
	};

	return {
		play: startSoundCue,
		wake: resolveAudioContext,
		stop: stopScheduledCues,
		isAudioReady: () => {
			return Boolean(audioContext);
		},
		isAudioRunning: () => {
			return Boolean(audioContext) && audioContext.state === "running";
		},
	};
};
