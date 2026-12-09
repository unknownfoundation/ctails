  // ---------- the page's one view, as the page opens: its entrance, and the thing its address names ----------
  function showView(target) {
    // Wait for the typefaces before starting the entrance. The head would otherwise jump from rest back to its first frame.
    var ink = function () { view.classList.add('inked'); root.classList.add('inks-ready'); };
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(ink, ink); else ink();
    $$(COMPARISON_FRAME, view).forEach(fitTable);
    if (target) {
      if (isRow(target)) setRowOpen(target, true, false);
      if (!isReturning) revealPageTarget(target);
      focusTargetHeading(target);
    }
    updateCurrentPanel();
  }
