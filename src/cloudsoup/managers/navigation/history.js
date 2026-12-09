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
  d.addEventListener('click', function (e) {
    var link = e.target.closest(LINK);
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (link.classList.contains('skip')) return;
    var href = link.getAttribute('href');
    var isLocal = href.startsWith('#');
    var fromSidebar = side.contains(link);
    var isCurrentPage = fromSidebar && link.getAttribute('aria-current') === 'page';
    var target = isLocal ? resolve(href) : isCurrentPage ? $(VIEW_NAME, view) : null;
    if (!target) return;
    closeDrawer(false);
    if (searchOpen) closeSearch(false);
    if (link.closest(RESULTS)) clearSearch();
    if (isRow(target)) setRow(target, true, true);
    if (fromSidebar) {
      // The default fragment jump or a reload would compete with bringing the heading into view.
      e.preventDefault();
      opening = false;
      var fragment = isLocal ? href : '';
      if (fragment !== location.hash) history.pushState(null, '', fragment || new URL('', location.href));
      bring(target, { behavior: 'smooth' });
      jumpFocus(target);
      followMarks();
      return;
    }
    if (location.hash === href) { bring(target); jumpFocus(target); followMarks(); }
  });
  window.addEventListener('hashchange', function () {
    var target = resolve(location.hash);
    if (!target) return;
    if (isRow(target)) setRow(target, true, false);
    bring(target); jumpFocus(target); followMarks();
  });
