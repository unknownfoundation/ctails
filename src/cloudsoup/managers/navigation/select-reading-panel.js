  // The reading line sits one quarter of the visible page below the tabs, subject to their minimum gap.
  var FOLLOW_SHARE = 0.25;
  function panelReadingLine(top, viewportHeight, minimumGap) {
    return top + Math.max(minimumGap, (viewportHeight - top) * FOLLOW_SHARE);
  }

  function selectReadingPanel(panels, line, targetPanel, targetBounds, top, viewportHeight, gap, atEnd) {
    if (targetPanel && targetBounds.top >= top - gap && targetBounds.top < viewportHeight) return targetPanel;
    for (const { panel, bounds } of panels()) {
      if (bounds.top <= line && bounds.bottom > line) return panel;
    }
    return atEnd();
  }
