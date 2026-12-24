// The player schedules the cue; these functions synthesize its audio layers.
import { MILLISECONDS_PER_SECOND } from "../consts/time.mjs";
const SOUND_ATTACK = "--sound-attack";
const SOUND_BAR = "--sound-bar";
const SOUND_CLICK = "--sound-click";
const SOUND_HORN = "--sound-horn";
const SOUND_KNOCK = "--sound-knock";
const SOUND_NOTE = "--sound-note";
const SOUND_RAIN = "--sound-rain";
const SOUND_SOFT = "--sound-soft";
export const SOUND_STRIKE = "--sound-strike";
const SOUND_SWISH = "--sound-swish";
export const SOUND_TAP = "--sound-tap";
const SOUND_TICK = "--sound-tick";

const buildNoiseBuffer = (context, duration) => {
	return context.createBuffer(
		1,
		Math.max(1, Math.round(context.sampleRate * duration)),
		context.sampleRate,
	);
};

const buildLayerSynthesis = ({
	settings,
	calculateDurationSeconds,
	readMasterGain,
	drawNoise,
}) => {
	const { silenceShare: silence } = settings;
	const buildGainEnvelope = (context, time, { peak, decay, attack }) => {
		const gainNode = context.createGain();

		gainNode.gain.setValueAtTime(silence, time);
		gainNode.gain.exponentialRampToValueAtTime(
			peak,
			time + (attack || calculateDurationSeconds(SOUND_ATTACK)),
		);
		gainNode.gain.exponentialRampToValueAtTime(silence, time + decay);
		gainNode.connect(readMasterGain() || context.destination);

		return gainNode;
	};
	const startTone = (
		context,
		time,
		{ from: startFrequency, to: endFrequency, peak, decay, attack },
	) => {
		const oscillator = context.createOscillator(),
			gainNode = buildGainEnvelope(context, time, { peak, decay, attack });

		oscillator.type = "sine";
		oscillator.frequency.setValueAtTime(startFrequency, time);
		if (endFrequency !== startFrequency)
			oscillator.frequency.exponentialRampToValueAtTime(
				endFrequency,
				time + decay * settings.glideShare,
			);
		oscillator.connect(gainNode);
		oscillator.start(time);
		oscillator.stop(time + decay + calculateDurationSeconds(SOUND_TAP));
	};
	const startNoise = (
		context,
		time,
		{ duration, frequency, quality, peak, sweepTo },
	) => {
		const buffer = buildNoiseBuffer(context, duration),
			samples = buffer.getChannelData(0);

		for (let index = 0; index < samples.length; index++)
			samples[index] = (drawNoise() * 2 - 1) * (1 - index / samples.length);

		const source = context.createBufferSource(),
			filter = context.createBiquadFilter(),
			gainNode = buildGainEnvelope(context, time, { peak, decay: duration });

		source.buffer = buffer;
		filter.type = "bandpass";
		filter.frequency.setValueAtTime(frequency, time);
		filter.Q.value = quality;
		if (sweepTo)
			filter.frequency.exponentialRampToValueAtTime(sweepTo, time + duration);
		source.connect(filter);
		filter.connect(gainNode);
		source.start(time);
	};
	// a soft burst: noise kept to a low band (band-pass at `frequency`, then a low-pass: no hiss), a soft attack (--sound-soft)
	// and an exponential decay to silence, so no click at either end
	const startSoftBurst = (
		context,
		time,
		{ duration, frequency, quality, peak },
	) => {
		const buffer = buildNoiseBuffer(context, duration),
			samples = buffer.getChannelData(0);

		for (let index = 0; index < samples.length; index++)
			samples[index] = drawNoise() * 2 - 1;

		const source = context.createBufferSource(),
			bandpass = context.createBiquadFilter(),
			lowpass = context.createBiquadFilter(),
			gainNode = buildGainEnvelope(context, time, {
				peak,
				decay: duration,
				attack: calculateDurationSeconds(SOUND_SOFT),
			});

		source.buffer = buffer;
		bandpass.type = "bandpass";
		bandpass.frequency.value = frequency;
		bandpass.Q.value = quality;
		lowpass.type = "lowpass";
		lowpass.frequency.value = settings.lowpassHz;
		source.connect(bandpass);
		bandpass.connect(lowpass);
		lowpass.connect(gainNode);
		source.start(time);
		source.stop(time + duration);
	};

	return { startTone, startNoise, startSoftBurst };
};

const buildCompositeSynthesis = (
	settings,
	calculateDurationSeconds,
	{
		readMasterGain,
		readClock,
		layers: { startTone, startNoise, startSoftBurst },
	},
) => {
	const { volumeShare: volume, silenceShare: silence } = settings;
	// no deal has sounded yet, so the first one always opens a new burst whatever the clock reads
	let dealIndex = 0,
		lastDealTime = Number.NEGATIVE_INFINITY;
	// within one deal each next card is a little quieter and a little lower, so a long deal does not hammer: the calls of
	// one deal come in one burst (the page lays them along the deal with `after`), a new burst starts the count again
	const calculateDealStep = (now) => {
		dealIndex =
			now - lastDealTime >
			calculateDurationSeconds(SOUND_BAR) * MILLISECONDS_PER_SECOND
				? 0
				: dealIndex + 1;
		lastDealTime = now;

		return dealIndex;
	};
	const startDeal = (context, time) => {
		const deal = settings.deal,
			dealStep = calculateDealStep(readClock());

		startSoftBurst(context, time, {
			duration: calculateDurationSeconds(SOUND_SWISH) * deal.lengthShare,
			frequency: deal.bandHz * deal.lowerShare ** dealStep,
			quality: deal.qualityRatio,
			peak:
				volume *
				deal.levelShare *
				Math.max(deal.quieterShare ** dealStep, deal.quietestShare),
		});
	};
	const startKnock = (context, time) => {
		const { body, click } = settings.knock;

		for (const tone of body)
			startTone(context, time, {
				from: tone.fromHz,
				to: tone.toHz,
				peak: volume * tone.levelShare,
				decay: calculateDurationSeconds(SOUND_KNOCK),
				attack: calculateDurationSeconds(SOUND_STRIKE),
			});
		startNoise(context, time, {
			duration: calculateDurationSeconds(SOUND_CLICK),
			frequency: click.bandHz,
			quality: click.qualityRatio,
			peak: volume * click.levelShare,
		});
	};
	const startPartials = (
		context,
		time,
		{ frequency, peak, duration, partials },
	) => {
		for (const partial of partials)
			startTone(context, time, {
				from: frequency * partial.partialRatio,
				to: frequency * partial.partialRatio,
				peak: peak * partial.levelShare,
				decay: duration * partial.lengthShare,
				attack: calculateDurationSeconds(SOUND_STRIKE),
			});
	};
	const startBar = (context, time, { frequency, level }) => {
		startPartials(context, time, {
			frequency,
			peak: volume * (level || 1),
			duration: calculateDurationSeconds(SOUND_BAR),
			partials: settings.bar,
		});
	};
	const startTick = (context, time, frequency) => {
		startPartials(context, time, {
			frequency,
			peak: volume,
			duration: calculateDurationSeconds(SOUND_TICK),
			partials: settings.tick,
		});
	};
	const startNotes = (context, time, { frequencies, level, step }) => {
		frequencies.forEach((frequency, index) => {
			startBar(
				context,
				time + index * calculateDurationSeconds(step || SOUND_NOTE),
				{
					frequency,
					level,
				},
			);
		});
	};
	const startRain = (context, time) => {
		const rain = settings.rain,
			duration = calculateDurationSeconds(SOUND_RAIN),
			step = calculateDurationSeconds(SOUND_TICK),
			count = Math.floor(duration / step);

		for (let index = 0; index < count; index++) {
			const kind = (index * rain.stride) % rain.kinds,
				edge = Math.min(
					1,
					(index + 1) / rain.fade,
					(count - index) / rain.fade,
				);
			startSoftBurst(
				context,
				time + index * step + (kind % 2) * step * rain.lag,
				{
					duration: calculateDurationSeconds(SOUND_CLICK) * rain.clicks,
					frequency: rain.bandHz + kind * rain.bandStep,
					quality: rain.qualityRatio,
					peak:
						volume *
						rain.levelShare *
						(rain.base + kind * rain.levelStep) *
						edge,
				},
			);
		}
	};
	const startHorn = (context, time) => {
		const {
			levelShare: level,
			holdShare: hold,
			reedsHz: reeds,
			wave,
		} = settings.horn;
		const duration = calculateDurationSeconds(SOUND_HORN),
			peak = volume * level,
			gainNode = context.createGain();

		gainNode.gain.setValueAtTime(silence, time);
		gainNode.gain.exponentialRampToValueAtTime(
			peak,
			time + calculateDurationSeconds(SOUND_SOFT),
		);
		gainNode.gain.setValueAtTime(peak, time + duration * hold);
		gainNode.gain.exponentialRampToValueAtTime(silence, time + duration);
		gainNode.connect(readMasterGain() || context.destination);
		for (const frequency of reeds) {
			const oscillator = context.createOscillator();
			oscillator.type = wave;
			oscillator.frequency.setValueAtTime(frequency, time);
			oscillator.connect(gainNode);
			oscillator.start(time);
			oscillator.stop(time + duration + calculateDurationSeconds(SOUND_TAP));
		}
	};

	return {
		startBar,
		startTick,
		startNotes,
		startKnock,
		startDeal,
		startRain,
		startHorn,
	};
};

export const buildSoundSynthesis = ({
	settings,
	calculateDurationSeconds,
	readMasterGain,
	sources: { drawNoise, readClock },
}) => {
	const layers = buildLayerSynthesis({
		settings,
		calculateDurationSeconds,
		readMasterGain,
		drawNoise,
	});

	return {
		...layers,
		...buildCompositeSynthesis(settings, calculateDurationSeconds, {
			readMasterGain,
			readClock,
			layers,
		}),
	};
};
