// The player schedules the cue; these functions synthesize its audio layers.
export const MS_PER_SECOND = 1000;
const SND_ATTACK = "--snd-attack";
const SND_BAR = "--snd-bar";
const SND_CLICK = "--snd-click";
const SND_HORN = "--snd-horn";
const SND_KNOCK = "--snd-knock";
const SND_NOTE = "--snd-note";
const SND_RAIN = "--snd-rain";
const SND_SOFT = "--snd-soft";
export const SND_STRIKE = "--snd-strike";
const SND_SWISH = "--snd-swish";
export const SND_TAP = "--snd-tap";
const SND_TICK = "--snd-tick";

function createLayerSynthesis(SETTINGS, sec, readMasterGain) {
	const { silence: SILENCE } = SETTINGS;
	function createGainEnvelope(c, t, peak, decay, attack) {
		const g = c.createGain();
		g.gain.setValueAtTime(SILENCE, t);
		g.gain.exponentialRampToValueAtTime(peak, t + (attack || sec(SND_ATTACK)));
		g.gain.exponentialRampToValueAtTime(SILENCE, t + decay);
		g.connect(readMasterGain() || c.destination);
		return g;
	}
	function scheduleTone(c, t, f0, f1, peak, decay, attack) {
		const o = c.createOscillator(),
			g = createGainEnvelope(c, t, peak, decay, attack);
		o.type = "sine";
		o.frequency.setValueAtTime(f0, t);
		if (f1 !== f0)
			o.frequency.exponentialRampToValueAtTime(f1, t + decay * SETTINGS.glide);
		o.connect(g);
		o.start(t);
		o.stop(t + decay + sec(SND_TAP));
	}
	function scheduleNoise(c, t, dur, freq, q, peak, sweepTo) {
		const n = c.createBuffer(
				1,
				Math.max(1, Math.round(c.sampleRate * dur)),
				c.sampleRate,
			),
			data = n.getChannelData(0);
		for (let i = 0; i < data.length; i++)
			data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
		const src = c.createBufferSource(),
			f = c.createBiquadFilter(),
			g = createGainEnvelope(c, t, peak, dur);
		src.buffer = n;
		f.type = "bandpass";
		f.frequency.setValueAtTime(freq, t);
		f.Q.value = q;
		if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
		src.connect(f);
		f.connect(g);
		src.start(t);
	}
	// a soft burst: noise kept to a low band (band-pass at `freq`, then a low-pass: no hiss), a soft attack (--snd-soft)
	// and an exponential decay to silence, so no click at either end
	function scheduleSoft(c, t, dur, freq, q, peak) {
		const n = c.createBuffer(
				1,
				Math.max(1, Math.round(c.sampleRate * dur)),
				c.sampleRate,
			),
			data = n.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		const src = c.createBufferSource(),
			bp = c.createBiquadFilter(),
			lp = c.createBiquadFilter(),
			g = createGainEnvelope(c, t, peak, dur, sec(SND_SOFT));
		src.buffer = n;
		bp.type = "bandpass";
		bp.frequency.value = freq;
		bp.Q.value = q;
		lp.type = "lowpass";
		lp.frequency.value = SETTINGS.lowpass;
		src.connect(bp);
		bp.connect(lp);
		lp.connect(g);
		src.start(t);
		src.stop(t + dur);
	}
	return { scheduleTone, scheduleNoise, scheduleSoft };
}

function createCompositeSynthesis(
	SETTINGS,
	sec,
	readMasterGain,
	{ scheduleTone, scheduleNoise, scheduleSoft },
) {
	const { volume: VOLUME, silence: SILENCE } = SETTINGS;
	let dealIndex = 0,
		lastDealTime = 0;
	// within one deal each next card is a little quieter and a little lower, so a long deal does not hammer: the calls of
	// one deal come in one burst (the page lays them along the deal with `after`), a new burst starts the count again
	function dealStep(now) {
		dealIndex =
			now - lastDealTime > sec(SND_BAR) * MS_PER_SECOND ? 0 : dealIndex + 1;
		lastDealTime = now;
		return dealIndex;
	}
	function scheduleDeal(c, t) {
		const d = SETTINGS.deal,
			k = dealStep(Date.now());
		scheduleSoft(
			c,
			t,
			sec(SND_SWISH) * d.length,
			d.band * d.lower ** k,
			d.q,
			VOLUME * d.level * Math.max(d.quieter ** k, d.quietest),
		);
	}
	function knockAt(c, t) {
		const { body, click } = SETTINGS.knock;
		for (const b of body)
			scheduleTone(
				c,
				t,
				b.from,
				b.to,
				VOLUME * b.level,
				sec(SND_KNOCK),
				sec(SND_STRIKE),
			);
		scheduleNoise(
			c,
			t,
			sec(SND_CLICK),
			click.band,
			click.q,
			VOLUME * click.level,
		);
	}
	// a sound of partials, each { partial, level, length } a share of the sound's own
	function schedulePartials(c, t, f, peak, len, list) {
		for (const p of list)
			scheduleTone(
				c,
				t,
				f * p.partial,
				f * p.partial,
				peak * p.level,
				len * p.length,
				sec(SND_STRIKE),
			);
	}
	function scheduleBar(c, t, f, level) {
		schedulePartials(
			c,
			t,
			f,
			VOLUME * (level || 1),
			sec(SND_BAR),
			SETTINGS.bar,
		);
	}
	function scheduleTick(c, t, f) {
		schedulePartials(c, t, f, VOLUME, sec(SND_TICK), SETTINGS.tick);
	}
	function scheduleNotes(c, t, fs, level, step) {
		fs.forEach((f, i) => {
			scheduleBar(c, t + i * sec(step || SND_NOTE), f, level);
		});
	}
	function scheduleRain(c, t) {
		const r = SETTINGS.rain,
			len = sec(SND_RAIN),
			step = sec(SND_TICK),
			n = Math.floor(len / step);
		for (let i = 0; i < n; i++) {
			const k = (i * r.stride) % r.kinds,
				edge = Math.min(1, (i + 1) / r.fade, (n - i) / r.fade);
			scheduleSoft(
				c,
				t + i * step + (k % 2) * step * r.lag,
				sec(SND_CLICK) * r.clicks,
				r.band + k * r.bandStep,
				r.q,
				VOLUME * r.level * (r.base + k * r.levelStep) * edge,
			);
		}
	}
	function scheduleHorn(c, t) {
		const { level, hold, reeds, wave } = SETTINGS.horn;
		const len = sec(SND_HORN),
			v = VOLUME * level,
			g = c.createGain();
		g.gain.setValueAtTime(SILENCE, t);
		g.gain.exponentialRampToValueAtTime(v, t + sec(SND_SOFT));
		g.gain.setValueAtTime(v, t + len * hold);
		g.gain.exponentialRampToValueAtTime(SILENCE, t + len);
		g.connect(readMasterGain() || c.destination);
		for (const f of reeds) {
			const o = c.createOscillator();
			o.type = wave;
			o.frequency.setValueAtTime(f, t);
			o.connect(g);
			o.start(t);
			o.stop(t + len + sec(SND_TAP));
		}
	}
	return {
		scheduleBar,
		scheduleTick,
		scheduleNotes,
		knockAt,
		scheduleDeal,
		scheduleRain,
		scheduleHorn,
	};
}

export function createSoundSynthesis(settings, sec, readMasterGain) {
	const layers = createLayerSynthesis(settings, sec, readMasterGain);
	return {
		...layers,
		...createCompositeSynthesis(settings, sec, readMasterGain, layers),
	};
}
