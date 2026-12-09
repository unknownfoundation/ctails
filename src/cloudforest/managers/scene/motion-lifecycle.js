  // Covers freeze active motion.
  function later(fn, at) { window.setTimeout(fn, at); }
  function shown(el) { return getComputedStyle(el).display !== 'none'; }
  function animate(el, frames, dur, ease) {
    if (!el.animate) return Promise.resolve();
    const timing={duration:ms(dur),easing:tok(ease)};
    return (motionBusy?trackMotion(el,frames,timing):el.animate(frames,timing)).finished.catch(function () {});
  }
