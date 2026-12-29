// The score of what a page plays: a script set into every page before its own, which writes down each call of the
// page's Web Audio in order, so two pages can be held to the same sound without a speaker. A line names the node (by
// the order the page made it), the call and its numbers; a time is written as the context's moment (@<seconds>, a
// time of 0 or none being the moment of the call), and the test writes each as its
// distance from the first moment of what it reads, so the same sound played a second later, or from a moment the page
// kept, reads the same; a buffer a page fills (a noise) is written as a fingerprint of its samples when it starts.
// window.__score holds the lines; the test reads and empties it.
export const SCORE = `(() => {
  const B = window.BaseAudioContext && BaseAudioContext.prototype;
  if (!B) return;
  const score = (window.__score = []);
  const DIGITS = 4;   // a number is written to this many decimals
  const n = (v) => (typeof v === 'number' ? Number(v.toFixed(DIGITS)) : v);
  let made = 0, ctx = null;
  const names = new WeakMap(), params = new WeakMap();
  const name = (node) => { if (!names.has(node)) names.set(node, node.constructor.name + '#' + ++made); return names.get(node); };
  const pn = (p) => params.get(p) || 'param';
  const from = (t) => '@' + (t > 0 ? t : ctx ? ctx.currentTime : 0);
  // a buffer's samples, every channel, folded to one number (FNV-1a over their 32-bit words, from its offset basis and
  // by its prime)
  const FNV_BASIS = 2166136261, FNV_PRIME = 16777619;
  const print = (b) => { if (!b) return 'none'; let h = FNV_BASIS; for (let c = 0; c < b.numberOfChannels; c++) for (const w of new Uint32Array(b.getChannelData(c).slice().buffer)) { h ^= w; h = Math.imul(h, FNV_PRIME) >>> 0; } return b.numberOfChannels + 'x' + b.length + '@' + b.sampleRate + ':' + h; };
  const wrap = (proto, method, line) => { const f = proto && proto[method]; if (!f) return; proto[method] = function (...a) { const r = f.apply(this, a); score.push(line(this, a)); return r; }; };
  const setter = (proto, key, line) => { const d = proto && Object.getOwnPropertyDescriptor(proto, key); if (!d || !d.set) return; Object.defineProperty(proto, key, { ...d, set(v) { d.set.call(this, v); score.push(line(this, v)); } }); };
  // every node a context makes, named, its params named by it
  for (const m of Object.getOwnPropertyNames(B).filter((x) => x.startsWith('create') && x !== 'createBuffer' && x !== 'createPeriodicWave')) {
    const f = B[m];
    B[m] = function (...a) {
      const node = f.apply(this, a);
      ctx = this;
      for (const k in node) { try { if (node[k] instanceof AudioParam) params.set(node[k], name(node) + '.' + k); } catch (e) { /* a getter that throws */ } }
      score.push(m + ' ' + name(node) + ' ' + JSON.stringify(a.map(n)));
      return node;
    };
  }
  const P = AudioParam.prototype;
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) wrap(P, m, (p, a) => pn(p) + ' ' + m + ' ' + n(a[0]) + ' at ' + from(a[1]));
  wrap(P, 'setTargetAtTime', (p, a) => pn(p) + ' setTargetAtTime ' + n(a[0]) + ' at ' + from(a[1]) + ' over ' + n(a[2]));
  wrap(P, 'cancelScheduledValues', (p, a) => pn(p) + ' cancel at ' + from(a[0]));
  setter(P, 'value', (p, v) => pn(p) + ' = ' + n(v));
  setter(window.OscillatorNode && OscillatorNode.prototype, 'type', (s, v) => name(s) + ' type ' + v);
  setter(window.BiquadFilterNode && BiquadFilterNode.prototype, 'type', (s, v) => name(s) + ' type ' + v);
  const S = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype;
  // a buffer source has its own start, which hides the shared one: a noise is heard only when both are wrapped
  const started = (s, a) => name(s) + ' start at ' + from(a[0]) + ('buffer' in s ? ' buffer ' + print(s.buffer) : '');
  for (const proto of [S, window.AudioBufferSourceNode && AudioBufferSourceNode.prototype]) if (proto && Object.hasOwn(proto, 'start')) wrap(proto, 'start', started);
  wrap(S, 'stop', (s, a) => name(s) + ' stop at ' + from(a[0]));
  wrap(AudioNode.prototype, 'connect', (s, a) => name(s) + ' -> ' + (a[0] instanceof AudioDestinationNode ? 'out' : a[0] instanceof AudioNode ? name(a[0]) : pn(a[0])));
})();`;

const SCORE_DIGITS = 4;

export const relativeScore = (lines) => {
	const moments = lines.flatMap((line) =>
		[...line.matchAll(/@(-?[\d.e-]+)/g)].map((match) => Number(match[1])),
	);
	const first = moments.length ? Math.min(...moments) : 0;
	return lines.map((line) =>
		line.replace(
			/@(-?[\d.e-]+)/g,
			(_match, time) =>
				`+${Number((Number(time) - first).toFixed(SCORE_DIGITS))}`,
		),
	);
};
