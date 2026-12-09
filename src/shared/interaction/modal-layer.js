  // ---------- the family's modal layer: an open layer (a dialog, a sheet) holds the focus. Everything outside it is
  // inert until it closes, save the dim under it (.dim), which a press closes it by. A layer over a layer holds its own
  // and gives back only what it took; a layer held already is held once. A part of a site's script (its build.json),
  // before the parts that open a layer ----------
  const DIM = 'dim';
  const UNHELD = /^(SCRIPT|STYLE|svg)$/i;
  const holds = [];
  function hold(layer) {
    if (holds.some((h) => h.layer === layer)) return;
    const took = [];
    for (let el = layer; el && el.parentElement && el !== document.body; el = el.parentElement) {
      for (const s of el.parentElement.children) {
        if (s === el || s.inert || s.classList.contains(DIM) || UNHELD.test(s.tagName)) continue;
        s.inert = true; took.push(s);
      }
    }
    holds.push({ layer, took });
  }
  function release(layer) {
    for (let i = holds.length - 1; i >= 0; i--) {
      if (holds[i].layer !== layer) continue;
      holds[i].took.forEach((s) => { s.inert = false; });
      holds.splice(i, 1); return;
    }
  }
