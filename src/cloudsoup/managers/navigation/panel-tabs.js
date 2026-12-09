  // ---------- the tabs: the panel being read is marked as the reader scrolls; a press moves to the panel ----------
  // a panel is the one being read once its head has passed this share of the window under the tabs
  var FOLLOW_SHARE = 0.25;
  var ticking = false;
  function followMarks() {
    ticking = false;
    var v = view;
    var marks = $(MARKS, v);
    if (!marks) return;
    var top = marks.getBoundingClientRect().bottom;
    var line = top + Math.max(px('--follow-min'), (window.innerHeight - top) * FOLLOW_SHARE);
    var panels = $$(PANEL, v), here = null;
    // a jump's target still in sight names its own panel (a short last section, "In the console", is not read as
    // the panel that starts under it)
    var id = fragmentId(location.hash);
    var t = id ? d.getElementById(id) : null;
    var tp = t && v.contains(t) ? t.closest(PANEL) : null;
    if (tp) { var tr = t.getBoundingClientRect(); if (tr.top >= top - px('--s-1') && tr.top < window.innerHeight) here = tp; }
    for (var i = 0; i < panels.length && !here; i++) {
      var r = panels[i].getBoundingClientRect();
      if (r.top <= line && r.bottom > line) { here = panels[i]; break; }
    }
    if (!here && window.innerHeight + window.scrollY >= d.documentElement.scrollHeight - px('--s-1')) here = panels[panels.length - 1] || null;
    $$('a', marks).forEach(function (a) {
      if (here && a.getAttribute('href') === '#' + here.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; window.requestAnimationFrame(followMarks); } }, { passive: true });
  window.addEventListener('resize', function () { followMarks(); fitTables(); });


  // Only a Tab press should reveal a link covered by the menu. Switching back to a tab restores its focus too.
  var movingByTab = false;
  onKeyboardFocus(function () {
    movingByTab = true;
    setTimeout(function () { movingByTab = false; }, 0);
  });
  main.addEventListener('focusin', function (event) {
    if (!movingByTab) return;
    var marks = $(MARKS, view);
    if (!marks) return;
    if (marks.contains(event.target)) return;
    var menu = marks.getBoundingClientRect();
    var target = event.target.getBoundingClientRect();
    if (menu.top <= 0 && target.top < menu.bottom && target.bottom > 0) {
      event.target.scrollIntoView({ block: 'start' });
    }
  });
