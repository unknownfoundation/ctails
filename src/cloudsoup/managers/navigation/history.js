  // Back can restore before the card's fonts and table columns reach their final positions.
  const READING_POSITION = 'soupReadingPosition';
  if (root.classList.contains('on-card')) {
    window.addEventListener('pagehide', function () {
      history.replaceState({...history.state,[READING_POSITION]:window.scrollY}, '');
    });
    window.addEventListener('pageshow', function (event) {
      const position = history.state?.[READING_POSITION];
      if ((!event.persisted && navigation?.type !== 'back_forward') || !Number.isFinite(position)) return;
      Promise.resolve(d.fonts?.ready).then(function () {
        requestAnimationFrame(function () {
          window.scrollTo({top:position, behavior:'instant'});
        });
      });
    });
  }

  // ---------- links to targets on this page ----------
  d.addEventListener('click', function (clickEvent) {
    var link = clickEvent.target.closest(LINK);
    if (!link || clickEvent.defaultPrevented || clickEvent.button !== 0 || clickEvent.metaKey || clickEvent.ctrlKey || clickEvent.shiftKey || clickEvent.altKey) return;
    if (link.classList.contains('skip')) return;
    var href = link.getAttribute('href');
    var isLocal = href.startsWith('#');
    var isFromSideColumn = side.contains(link);
    var isCurrentPage = isFromSideColumn && link.getAttribute('aria-current') === 'page';
    var target = isLocal ? resolveViewFragment(href) : isCurrentPage ? $(VIEW_NAME, view) : null;
    if (!target) return;
    closeDrawer(false);
    if (searchOpen) closeSearch(false);
    if (link.closest(RESULTS)) clearSearch();
    if (isRow(target)) setRowOpen(target, true, true);
    if (isFromSideColumn) {
      // The default fragment jump or a reload would compete with bringing the heading into view.
      clickEvent.preventDefault();
      isOpeningPage = false;
      var fragment = isLocal ? href : '';
      if (fragment !== location.hash) history.pushState(null, '', fragment || new URL('', location.href));
      revealPageTarget(target, { behavior: 'smooth' });
      focusTargetHeading(target);
      updateCurrentPanel();
      return;
    }
    if (location.hash === href) { revealPageTarget(target); focusTargetHeading(target); updateCurrentPanel(); }
  });
  window.addEventListener('hashchange', function () {
    var target = resolveViewFragment(location.hash);
    if (!target) return;
    if (isRow(target)) setRowOpen(target, true, false);
    revealPageTarget(target); focusTargetHeading(target); updateCurrentPanel();
  });
