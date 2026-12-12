  // Motion reads the computed tokens.
  var MS = 'ms', MS_PER_S = 1000;
  function tok(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  // a token written as a sum (calc(…)) is resolved by the browser on a probe element, as a duration
  function ms(name) {
    var v = tok(name);
    if (/^calc/.test(v)) { const p = d.createElement('i'); p.style.transitionDuration = v; d.body.appendChild(p); v = getComputedStyle(p).transitionDuration; p.remove(); }
    return v.slice(-MS.length) === MS ? parseFloat(v) : parseFloat(v) * MS_PER_S;
  }
