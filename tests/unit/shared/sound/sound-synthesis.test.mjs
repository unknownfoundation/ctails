import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSoundSynthesis } from "../../../../src/shared/sound/sound-synthesis.mjs";

it("a sliding tone uses the gain envelope and a flat tone leaves the frequency fixed", () => {
	const notes = [];
	const durations = new Map([
		["--sound-attack", 0.125],
		["--sound-tap", 0.25],
	]);
	const master = {};
	const makeParameter = () => ({
		setValueAtTime: (value, at) => notes.push(["set", value, at]),
		exponentialRampToValueAtTime: (value, at) =>
			notes.push(["ramp", value, at]),
	});
	const gain = {
		gain: makeParameter(),
		connect: (to) => notes.push(["gain", to === master]),
	};
	const oscillator = {
		frequency: makeParameter(),
		connect: (to) => notes.push(["oscillator", to === gain]),
		start: (at) => notes.push(["start", at]),
		stop: (at) => notes.push(["stop", at]),
	};
	const context = {
		createGain: () => gain,
		createOscillator: () => oscillator,
		destination: {},
	};
	const { startTone } = buildSoundSynthesis({
		settings: { silenceShare: 0.001, glideShare: 0.5 },
		calculateDurationSeconds: (name) => durations.get(name),
		readMasterGain: () => master,
		sources: { drawNoise: () => 0.75, readClock: () => 1000 },
	});
	const note = { from: 220, peak: 0.5, decay: 0.5 };
	startTone(context, 1, { ...note, to: 440 });
	assert.equal(oscillator.type, "sine");
	assert.deepEqual(notes.splice(0), [
		["set", 0.001, 1],
		["ramp", 0.5, 1.125],
		["ramp", 0.001, 1.5],
		["gain", true],
		["set", 220, 1],
		["ramp", 440, 1.25],
		["oscillator", true],
		["start", 1],
		["stop", 1.75],
	]);
	startTone(context, 2, { ...note, to: 220, attack: 0.25 });
	assert.deepEqual(notes, [
		["set", 0.001, 2],
		["ramp", 0.5, 2.25],
		["ramp", 0.001, 2.5],
		["gain", true],
		["set", 220, 2],
		["oscillator", true],
		["start", 2],
		["stop", 2.75],
	]);
});

const openSynthesisContext = () => {
	const starts = [];
	const stops = [];
	const sweeps = [];
	const buffers = [];
	const channels = [];
	const filterNodes = [];
	const gainNodes = [];
	const sources = [];
	const oscillators = [];
	const audioParameter = () => {
		const parameter = {
			value: undefined,
			setValueAtTime: (value) => {
				parameter.value = value;
			},
			exponentialRampToValueAtTime: (value, at) => sweeps.push([value, at]),
		};
		return parameter;
	};
	const node = () => {
		const audioNode = {
			connect: (destination) => {
				audioNode.output = destination;
			},
			stop: (at) => stops.push(at),
		};
		return audioNode;
	};
	const createBuffer = (channelCount, frames, rate) => {
		const samples = new Float32Array(frames);
		buffers.push(samples);
		return {
			samples,
			getChannelData: (index) => {
				channels.push([channelCount, index, rate]);
				return samples;
			},
		};
	};
	const createBufferSource = () => {
		const source = node();
		source.start = (at) =>
			starts.push(["noise", at, source.output?.frequency.value]);
		sources.push(source);
		return source;
	};
	const createOscillator = () => {
		const oscillator = node();
		oscillator.frequency = audioParameter();
		oscillator.start = (at) =>
			starts.push([oscillator.type, at, oscillator.frequency.value]);
		oscillators.push(oscillator);
		return oscillator;
	};
	const context = {
		sampleRate: 16,
		destination: {},
		createBuffer,
		createBufferSource,
		createBiquadFilter: () => {
			const filter = node();
			filter.frequency = audioParameter();
			filter.Q = {};
			filterNodes.push(filter);
			return filter;
		},
		createGain: () => {
			const gain = node();
			gain.envelope = [];
			gain.gain = {
				setValueAtTime: (value, at) => gain.envelope.push(["set", value, at]),
				exponentialRampToValueAtTime: (value, at) =>
					gain.envelope.push(["ramp", value, at]),
			};
			gainNodes.push(gain);
			return gain;
		},
		createOscillator,
	};
	return {
		context,
		starts,
		stops,
		sweeps,
		buffers,
		channels,
		filterNodes,
		gainNodes,
		sources,
		oscillators,
	};
};

const CUE_DURATIONS = {
	"--sound-attack": 0.125,
	"--sound-bar": 1,
	"--sound-click": 0.125,
	"--sound-horn": 0.25,
	"--sound-knock": 0.125,
	"--sound-note": 0.25,
	"--sound-rain": 0.625,
	"--sound-soft": 0.125,
	"--sound-strike": 0.125,
	"--sound-swish": 0.125,
	"--sound-tap": 0.125,
	"--sound-tick": 0.125,
};
const PARTIALS = [{ partialRatio: 1, levelShare: 1, lengthShare: 1 }];

const SYNTHESIS_SETTINGS = {
	volumeShare: 0.5,
	silenceShare: 0.001,
	lowpassHz: 400,
	bar: PARTIALS,
	tick: PARTIALS,
	knock: {
		body: [{ fromHz: 55, toHz: 55, levelShare: 1 }],
		click: { bandHz: 700, qualityRatio: 1, levelShare: 1 },
	},
	deal: {
		bandHz: 400,
		lengthShare: 1,
		lowerShare: 0.5,
		qualityRatio: 1,
		levelShare: 1,
		quieterShare: 0.5,
		quietestShare: 0.25,
	},
	rain: {
		kinds: 3,
		stride: 1,
		fade: 2,
		lag: 1,
		bandHz: 100,
		bandStep: 10,
		clicks: 1,
		qualityRatio: 1,
		levelShare: 1,
		base: 1,
		levelStep: 0.5,
	},
	horn: { levelShare: 1, holdShare: 0.5, reedsHz: [55, 110], wave: "triangle" },
};

const openSynthesis = (readClock = () => 1000) => {
	const synthesis = buildSoundSynthesis({
		settings: SYNTHESIS_SETTINGS,
		calculateDurationSeconds: (name) => CUE_DURATIONS[name],
		readMasterGain: () => undefined,
		sources: { drawNoise: () => 0.75, readClock },
	});
	return { synthesis, ...openSynthesisContext() };
};

const NOISE = { duration: 0.25, frequency: 800, quality: 1, peak: 0.5 };

it("starts fading noise with the supplied draws and sweeps its band", () => {
	const {
		synthesis,
		context,
		starts,
		sweeps,
		buffers,
		channels,
		filterNodes,
		gainNodes,
		sources,
	} = openSynthesis();

	synthesis.startNoise(context, 10, { ...NOISE, sweepTo: 1200 });

	assert.deepEqual(
		buffers.map((samples) => [...samples]),
		[[0.5, 0.375, 0.25, 0.125]],
	);
	assert.deepEqual(starts, [["noise", 10, 800]]);
	assert.deepEqual(sweeps, [[1200, 10.25]]);
	assert.deepEqual(channels, [[1, 0, 16]]);
	assert.equal(sources[0].buffer.samples, buffers[0]);
	const [band] = filterNodes;
	assert.equal(band.type, "bandpass");
	assert.equal(band.frequency.value, 800);
	assert.equal(band.Q.value, 1);
	assert.equal(band.output, gainNodes[0]);
});

it("keeps a sub-frame noise duration audible for one frame", () => {
	const { synthesis, context, buffers } = openSynthesis();
	synthesis.startNoise(context, 100, { ...NOISE, duration: 0.001 });
	assert.deepEqual(
		buffers.map((samples) => samples.length),
		[1],
	);
});

it("passes soft burst noise through the low-pass filter and stops at its duration", () => {
	const {
		synthesis,
		context,
		starts,
		stops,
		buffers,
		channels,
		filterNodes,
		gainNodes,
		sources,
	} = openSynthesis();

	synthesis.startSoftBurst(context, 20, { ...NOISE, frequency: 600 });

	assert.deepEqual(
		buffers.map((samples) => [...samples]),
		[[0.5, 0.5, 0.5, 0.5]],
	);
	assert.deepEqual(starts, [["noise", 20, 600]]);
	assert.deepEqual(stops, [20.25]);
	assert.deepEqual(channels, [[1, 0, 16]]);
	assert.equal(sources[0].buffer.samples, buffers[0]);
	assert.deepEqual(
		filterNodes.map(({ type, frequency, Q }) => [
			type,
			frequency.value,
			Q.value,
		]),
		[
			["bandpass", 600, 1],
			["lowpass", 400, undefined],
		],
	);
	const [band, lowpass] = filterNodes;
	assert.equal(band.output, lowpass);
	assert.equal(lowpass.output, gainNodes[0]);
});

it("starts a bar cue at its given pitch and applies its envelope", () => {
	const { synthesis, context, starts, gainNodes } = openSynthesis();

	synthesis.startBar(context, 30, { frequency: 220 });

	assert.deepEqual(starts, [["sine", 30, 220]]);
	assert.deepEqual(gainNodes[0].envelope, [
		["set", 0.001, 30],
		["ramp", 0.5, 30.125],
		["ramp", 0.001, 31],
	]);
});

it("starts a tick cue at its given pitch and time", () => {
	const { synthesis, context, starts } = openSynthesis();
	synthesis.startTick(context, 40, 330);
	assert.deepEqual(starts, [["sine", 40, 330]]);
});

it("spaces the pitches in a sequence by one note duration", () => {
	const { synthesis, context, starts } = openSynthesis();
	synthesis.startNotes(context, 50, { frequencies: [100, 200], level: 0.5 });
	assert.deepEqual(starts, [
		["sine", 50, 100],
		["sine", 50.25, 200],
	]);
});

it("starts the body and click of a knock at the same time", () => {
	const { synthesis, context, starts } = openSynthesis();
	synthesis.startKnock(context, 60);
	assert.deepEqual(starts, [
		["sine", 60, 55],
		["noise", 60, 700],
	]);
});

it("lowers the pitch of a closely timed deal and restores it beyond the interval", () => {
	let clock = 2000;
	const { synthesis, context, starts } = openSynthesis(() => clock);

	synthesis.startDeal(context, 70);
	clock = 3000;
	synthesis.startDeal(context, 71);
	clock = 4001;
	synthesis.startDeal(context, 72);

	assert.deepEqual(starts, [
		["noise", 70, 400],
		["noise", 71, 200],
		["noise", 72, 400],
	]);
});

it("sounds the first deal at the opening pitch even when the clock reads under one bar", () => {
	const { synthesis, context, starts } = openSynthesis(() => 10);

	synthesis.startDeal(context, 70);
	synthesis.startDeal(context, 71);

	assert.deepEqual(starts, [
		["noise", 70, 400],
		["noise", 71, 200],
	]);
});

it("layers rain bursts at their scheduled pitches and levels", () => {
	const { synthesis, context, starts, gainNodes } = openSynthesis();

	synthesis.startRain(context, 80);

	assert.deepEqual(starts, [
		["noise", 80, 100],
		["noise", 80.25, 110],
		["noise", 80.25, 120],
		["noise", 80.375, 100],
		["noise", 80.625, 110],
	]);
	assert.deepEqual(
		gainNodes.map((gain) => gain.envelope[1][1]),
		[0.25, 0.75, 1, 0.5, 0.375],
	);
});

it("starts both horn reeds through one gain envelope and stops them together", () => {
	const { synthesis, context, starts, stops, gainNodes, oscillators } =
		openSynthesis();

	synthesis.startHorn(context, 90);

	assert.deepEqual(starts, [
		["triangle", 90, 55],
		["triangle", 90, 110],
	]);
	const [hornGain] = gainNodes;
	assert.deepEqual(hornGain.envelope, [
		["set", 0.001, 90],
		["ramp", 0.5, 90.125],
		["set", 0.5, 90.125],
		["ramp", 0.001, 90.25],
	]);
	assert.equal(hornGain.output, context.destination);
	assert.deepEqual(
		oscillators.map((oscillator) => oscillator.output),
		[hornGain, hornGain],
	);
	assert.deepEqual(stops, [90.375, 90.375]);
});
