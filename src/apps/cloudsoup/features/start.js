  // ---------- start: states by address (?q=, ?drawer=open, ?search=open, ?dialog=about, #<a thing>) ----------
  $$(ROW_BUTTON).forEach(button => { button.hidden = false; });
  var p = REVIEW_QUERY;
  if (bar) bar.hidden = false; topbar.hidden = false; search.hidden = false;
  var stickyTabs = $(MARKS, main);
  function measureTabs() {
    if (stickyTabs) root.style.setProperty('--marks-h', Math.ceil(stickyTabs.getBoundingClientRect().height) + 'px');
  }
  measureTabs();
  if (stickyTabs && window.ResizeObserver) new ResizeObserver(measureTabs).observe(stickyTabs);
  if (window.ResizeObserver) {
    var measureBars = new ResizeObserver(function () {
      root.style.setProperty('--top-h', topbar.offsetHeight + 'px');
      root.style.setProperty('--fam-h', familyBar.offsetHeight + 'px');
    });
    measureBars.observe(topbar);
    measureBars.observe(familyBar);
  }
  // while the page is opening, a face that arrives late makes the list's rows taller and the current area's row slides
  // down out of sight: it is brought back each time the list's height changes, until the reader first touches the page
  // or moves inside it (then the list stays where the reader leaves it)
  var opening = true;
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { fitTables(); if (opening) revealArea(true); });
  ['wheel', 'touchstart', 'pointerdown'].forEach(function (ev) { d.addEventListener(ev, function () { opening = false; }, { once: true, passive: true }); });
  observeKeyboardInput(function () { opening = false; });
  var areasList = $('.side .areas');
  if (window.ResizeObserver && areasList) new ResizeObserver(function () { if (opening) revealArea(true); }).observe(areasList);
  narrow.addEventListener('change', function () { setDrawerMode(); runSearch(); });
  var start = resolve(location.hash);
  showView(start);
  window.addEventListener('load', function () {
    if (opening) revealArea(true);
    measureTabs();
    if (start && opening && !returning && !drawerOpen && !searchOpen && !about.open) {
      start.scrollIntoView({ block: 'start' });
    }
    followMarks();
  });
  setDrawerMode();
  revealArea(true);
  if (p.get(PARAM.drawer) === 'open') openDrawer(true);
  if (p.get(PARAM.search) === 'open' || p.has(PARAM.q)) {
    openSearch();
    if (p.has(PARAM.q)) { find.value = p.get(PARAM.q); requestSearch(); runSearch(); }
  }
  var aboutId = fragmentId(location.hash);
  var aboutTarget = aboutId ? d.getElementById(aboutId) : null;
  if (p.get(PARAM.dialog) === 'about' || (aboutTarget && about.contains(aboutTarget))) {
    openAbout();
    if (aboutTarget && about.contains(aboutTarget)) aboutTarget.scrollIntoView({ block: 'center' });
  }
