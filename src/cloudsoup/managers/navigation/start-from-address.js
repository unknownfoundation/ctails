  // Show the controls before measuring the bars and restoring the addressed view.
  $$(ROW_BUTTON).forEach(button => { button.hidden = false; });
  var reviewParameters = REVIEW_QUERY;
  if (bar) bar.hidden = false; topbar.hidden = false; search.hidden = false;
  var stickyTabs = $(MARKS, main);
  observeHeaderSizes();
  trackOpeningLayout();
  narrow.addEventListener('change', function () { updateResponsiveLayout(); runSearch(); });
  var fragmentTarget = resolveViewFragment(location.hash);
  showView(fragmentTarget);
  window.addEventListener('load', function () {
    if (isOpeningPage) revealArea(true);
    measureTabs();
    if (fragmentTarget && isOpeningPage && !isReturning && !drawerOpen && !searchOpen && !about.open) {
      fragmentTarget.scrollIntoView({ block: 'start' });
    }
    updateCurrentPanel();
  });
  updateResponsiveLayout();
  revealArea(true);
  if (reviewParameters.get(PARAM.drawer) === 'open') openDrawer(true);
  if (reviewParameters.get(PARAM.search) === 'open' || reviewParameters.has(PARAM.q)) {
    openSearch();
    if (reviewParameters.has(PARAM.q)) { find.value = reviewParameters.get(PARAM.q); requestSearch(); runSearch(); }
  }
  var aboutId = readFragmentId(location.hash);
  var aboutTarget = aboutId ? d.getElementById(aboutId) : null;
  if (reviewParameters.get(PARAM.dialog) === 'about' || (aboutTarget && about.contains(aboutTarget))) {
    openAbout();
    if (aboutTarget && about.contains(aboutTarget)) aboutTarget.scrollIntoView({ block: 'center' });
  }
