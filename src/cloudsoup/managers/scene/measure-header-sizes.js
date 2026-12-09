  // Font loading and a wrapped heading can change either bar after the page opens.
  function measureTabs() {
    if (stickyTabs) root.style.setProperty('--marks-h', Math.ceil(stickyTabs.getBoundingClientRect().height) + 'px');
  }
  function observeHeaderSizes() {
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
  }
