  // ---------- the tabs: the panel being read is marked as the reader scrolls; a press moves to the panel ----------
  var isUpdateScheduled = false;
  function updateCurrentPanel() {
    isUpdateScheduled = false;
    var currentView = view;
    var marks = $(MARKS, currentView);
    if (!marks) return;
    var top = marks.getBoundingClientRect().bottom;
    var line = panelReadingLine(top, window.innerHeight, px('--follow-min'));
    var panels = $$(PANEL, currentView), currentPanel = null;
    // A short fragment target keeps its panel selected while it remains visible under the tabs.
    var id = readFragmentId(location.hash);
    var target = id ? d.getElementById(id) : null;
    var targetPanel = target && currentView.contains(target) ? target.closest(PANEL) : null;
    var targetBounds = targetPanel && target.getBoundingClientRect();
    function* measuredPanels() {
      for (const panel of panels) yield { panel, bounds: panel.getBoundingClientRect() };
    }
    function lastPanelAtPageEnd() {
      return window.innerHeight + window.scrollY >= d.documentElement.scrollHeight - px('--s-1') ? panels[panels.length - 1] || null : null;
    }
    currentPanel = selectReadingPanel(measuredPanels, line, targetPanel, targetBounds, top, window.innerHeight, targetPanel && px('--s-1'), lastPanelAtPageEnd);
    $$('a', marks).forEach(function (panelLink) {
      if (currentPanel && panelLink.getAttribute('href') === '#' + currentPanel.id) panelLink.setAttribute('aria-current', 'location'); else panelLink.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', function () { if (!isUpdateScheduled) { isUpdateScheduled = true; window.requestAnimationFrame(updateCurrentPanel); } }, { passive: true });


  // Only a Tab press should reveal a link covered by the menu. Switching back to a tab restores its focus too.
  var isMovingByTab = false;
  onKeyboardFocus(function () {
    isMovingByTab = true;
    setTimeout(function () { isMovingByTab = false; }, 0);
  });
  main.addEventListener('focusin', function (event) {
    if (!isMovingByTab) return;
    var marks = $(MARKS, view);
    if (!marks) return;
    if (marks.contains(event.target)) return;
    var menu = marks.getBoundingClientRect();
    var target = event.target.getBoundingClientRect();
    if (menu.top <= 0 && target.top < menu.bottom && target.bottom > 0) {
      event.target.scrollIntoView({ block: 'start' });
    }
  });
