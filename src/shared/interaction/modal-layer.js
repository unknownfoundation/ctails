  // ---------- the family's modal layer: an open layer (a dialog, a sheet) holds the focus. Everything outside it is
  // inert until it closes, save the dim under it (.dim), which a press closes it by. A layer over a layer holds its own
  // and gives back only what it took; a layer held already is held once. A part of a site's script (its build.json),
  // before the parts that open a layer ----------
  const DIM = 'dim';
  const UNHELD = /^(SCRIPT|STYLE|svg)$/i;
  const heldLayers = [];
  function hold(layer) {
    if (heldLayers.some((heldLayer) => heldLayer.layer === layer)) return;
    const inertSiblings = [];
    for (let element = layer; element && element.parentElement && element !== document.body; element = element.parentElement) {
      for (const sibling of element.parentElement.children) {
        if (sibling === element || sibling.inert || sibling.classList.contains(DIM) || UNHELD.test(sibling.tagName)) continue;
        sibling.inert = true; inertSiblings.push(sibling);
      }
    }
    heldLayers.push({ layer, took: inertSiblings });
  }
  function release(layer) {
    for (let i = heldLayers.length - 1; i >= 0; i--) {
      if (heldLayers[i].layer !== layer) continue;
      heldLayers[i].took.forEach((sibling) => { sibling.inert = false; });
      heldLayers.splice(i, 1); return;
    }
  }
