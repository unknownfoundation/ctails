  // ---------- tokens: every duration, curve and length the script uses is read from the stylesheet's tokens ----------
  var MS = 'ms', MS_PER_S = 1000;
  function tok(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  // a token written as a sum (calc(…)) is resolved by the browser on a probe element, as a duration
  function ms(name) {
    var v = tok(name);
    if (/^calc/.test(v)) { var p = d.createElement('i'); p.style.transitionDuration = v; d.body.appendChild(p); v = getComputedStyle(p).transitionDuration; p.remove(); }
    return v.slice(-MS.length) === MS ? parseFloat(v) : parseFloat(v) * MS_PER_S;
  }
  function later(fn, at) { window.setTimeout(fn, at); }
  function shown(el) { return getComputedStyle(el).display !== 'none'; }
  function animate(el, frames, dur, ease) {
    if (!el.animate) return Promise.resolve();
    const timing={duration:ms(dur),easing:tok(ease)};
    return (motionBusy?trackMotion(el,frames,timing):el.animate(frames,timing)).finished.catch(function () {});
  }
  function delta(from, to) {
    var a = from.getBoundingClientRect ? from.getBoundingClientRect() : from, b = to.getBoundingClientRect();
    return { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2), s: a.width / (b.width || 1) };
  }
