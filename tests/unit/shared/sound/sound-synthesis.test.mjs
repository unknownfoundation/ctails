import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSoundSynthesis } from "../../../../src/shared/sound/sound-synthesis.mjs";

it("a sliding tone uses the gain envelope and a flat tone leaves the frequency fixed", () => {
	const notes = [];
	const durations = new Map([
		["--snd-attack", 0.125],
		["--snd-tap", 0.25],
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
	const { startTone } = buildSoundSynthesis(
		{ silence: 0.001, glide: 0.5 },
		(name) => durations.get(name),
		() => master,
		{ drawNoise: () => 0.75, readClock: () => 1000 },
	);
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
	"--snd-attack": 0.125,
	"--snd-bar": 1,
	"--snd-click": 0.125,
	"--snd-horn": 0.25,
	"--snd-knock": 0.125,
	"--snd-note": 0.25,
	"--snd-rain": 0.625,
	"--snd-soft": 0.125,
	"--snd-strike": 0.125,
	"--snd-swish": 0.125,
	"--snd-tap": 0.125,
	"--snd-tick": 0.125,
};
const PARTIALS = [{ partial: 1, level: 1, length: 1 }];

const SYNTHESIS_SETTINGS = {
	volume: 0.5,
	silence: 0.001,
	lowpass: 400,
	bar: PARTIALS,
	tick: PARTIALS,
	knock: {
		body: [{ from: 55, to: 55, level: 1 }],
		click: { band: 700, quality: 1, level: 1 },
	},
	deal: {
		band: 400,
		length: 1,
		lower: 0.5,
		quality: 1,
		level: 1,
		quieter: 0.5,
		quietest: 0.25,
	},
	rain: {
		kinds: 3,
		stride: 1,
		fade: 2,
		lag: 1,
		band: 100,
		bandStep: 10,
		clicks: 1,
		quality: 1,
		level: 1,
		base: 1,
		levelStep: 0.5,
	},
	horn: { level: 1, hold: 0.5, reeds: [55, 110], wave: "triangle" },
};

it("noise uses the supplied draws and deal timing uses the supplied clock", () => {
	const {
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
	} = openSynthesisContext();
	let clock = 1000;
	const synthesis = buildSoundSynthesis(
		SYNTHESIS_SETTINGS,
		(name) => CUE_DURATIONS[name],
		() => undefined,
		{ drawNoise: () => 0.75, readClock: () => clock },
	);
	const noise = { duration: 0.25, frequency: 800, quality: 1, peak: 0.5 };
	synthesis.startNoise(context, 10, { ...noise, sweepTo: 1200 });
	synthesis.startSoftBurst(context, 20, { ...noise, frequency: 600 });
	assert.deepEqual(
		buffers.map((samples) => [...samples]),
		[
			[0.5, 0.375, 0.25, 0.125],
			[0.5, 0.5, 0.5, 0.5],
		],
	);
	assert.deepEqual(starts.splice(0), [
		["noise", 10, 800],
		["noise", 20, 600],
	]);
	assert.deepEqual(sweeps, [[1200, 10.25]]);
	assert.deepEqual(stops.splice(0), [20.25]);
	assert.deepEqual(channels, [
		[1, 0, 16],
		[1, 0, 16],
	]);
	assert.deepEqual(
		sources.map((source) => source.buffer?.samples),
		buffers,
	);
	assert.deepEqual(
		filterNodes.map(({ type, frequency, Q }) => [
			type,
			frequency.value,
			Q.value,
		]),
		[
			["bandpass", 800, 1],
			["bandpass", 600, 1],
			["lowpass", 400, undefined],
		],
	);
	const [noiseBand, burstBand, burstLowpass] = filterNodes;
	assert.equal(noiseBand.output, gainNodes[0]);
	assert.equal(burstBand.output, burstLowpass);
	assert.equal(burstLowpass.output, gainNodes[1]);

	synthesis.startBar(context, 30, { frequency: 220 });
	synthesis.startTick(context, 40, 330);
	synthesis.startNotes(context, 50, { frequencies: [100, 200], level: 0.5 });
	synthesis.startKnock(context, 60);
	assert.deepEqual(starts.splice(0), [
		["sine", 30, 220],
		["sine", 40, 330],
		["sine", 50, 100],
		["sine", 50.25, 200],
		["sine", 60, 55],
		["noise", 60, 700],
	]);
	assert.deepEqual(gainNodes[2].envelope, [
		["set", 0.001, 30],
		["ramp", 0.5, 30.125],
		["ramp", 0.001, 31],
	]);

	clock = 2000;
	synthesis.startDeal(context, 70);
	clock = 3000;
	synthesis.startDeal(context, 71);
	clock = 4001;
	synthesis.startDeal(context, 72);
	synthesis.startRain(context, 80);
	synthesis.startHorn(context, 90);
	assert.deepEqual(starts, [
		["noise", 70, 400],
		["noise", 71, 200],
		["noise", 72, 400],
		["noise", 80, 100],
		["noise", 80.25, 110],
		["noise", 80.25, 120],
		["noise", 80.375, 100],
		["noise", 80.625, 110],
		["triangle", 90, 55],
		["triangle", 90, 110],
	]);
	assert.deepEqual(
		gainNodes.slice(-6, -1).map((gain) => gain.envelope[1][1]),
		[0.25, 0.75, 1, 0.5, 0.375],
	);
	const hornGain = gainNodes.at(-1);
	assert.deepEqual(hornGain.envelope, [
		["set", 0.001, 90],
		["ramp", 0.5, 90.125],
		["set", 0.5, 90.125],
		["ramp", 0.001, 90.25],
	]);
	assert.equal(hornGain.output, context.destination);
	assert.deepEqual(
		oscillators.slice(-2).map((oscillator) => oscillator.output),
		[hornGain, hornGain],
	);
	assert.deepEqual(stops.slice(-2), [90.375, 90.375]);
	synthesis.startNoise(context, 100, { ...noise, duration: 0.001 });
	assert.equal(buffers.at(-1).length, 1);
});
