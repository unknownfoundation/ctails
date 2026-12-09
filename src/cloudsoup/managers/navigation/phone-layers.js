  // The phone head and its navigation share one modal boundary while the drawer is open.
  var drawerOpen = false, searchOpen = false;
  var drawer = $('#drawer');
  var behind = [$('.skip'), main, bar, search, foot, ...topbar.children, side].filter(Boolean);
  function holdPhoneLayer(layer) {
    behind.forEach(element => { element.inert = element !== layer && (layer !== drawer || (element !== servB && element !== side)); });
  }
  function releasePhoneLayer() {
    behind.forEach(element => { element.inert = false; });
    side.inert = narrow.matches && !drawerOpen;
  }
  function trap(keyEvent, layer) {
    if (keyEvent.key !== 'Tab') return;
    const stops = $$('a[href], button:not([disabled]), input, summary', layer)
      .filter(element => !element.closest(INERT) && element.getClientRects().length > 0);
    stops.push(...familyNotices.controls());
    const first = stops[0], last = stops[stops.length - 1];
    if (!first) return;
    if (!stops.includes(d.activeElement) || (keyEvent.shiftKey && d.activeElement === first) ||
        (!keyEvent.shiftKey && d.activeElement === last)) {
      keyEvent.preventDefault();
      (keyEvent.shiftKey ? last : first).focus();
    }
  }

  function updateResponsiveLayout() {
    if (narrow.matches) {
      side.inert = !drawerOpen;
    } else {
      if (drawerOpen) closeDrawer(false);
      if (searchOpen) closeSearch(false);
      side.inert = false;
    }
    placeMasthead();
    placeSearchResults();
  }
  function focusCurrentDrawerLink() {
    var here = $('a.go[aria-current="page"]', side) || $('.aa.is-current > .go-aa', side);
    if (here) {
      here.scrollIntoView({ block: 'nearest' });
      focusWithoutRing(here);
    } else servB.focus();
  }
  function openDrawer(isInstant) {
    if (!narrow.matches || drawerOpen) return;
    if (searchOpen) closeSearch(false);
    drawerOpen = true;
    root.style.setProperty('--top-h', topbar.offsetHeight + 'px');
    root.classList.add('drawer-open');
    if (isInstant) root.classList.add('still');
    side.classList.add('open'); root.classList.add('has-open-layer');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('data-window-open', '');
    drawer.setAttribute('aria-labelledby', 'services');
    holdPhoneLayer(drawer);
    servB.setAttribute('aria-expanded', 'true');
    side.scrollTop = 0;
    focusCurrentDrawerLink();
    if (isInstant) window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { root.classList.remove('still'); }); });
  }
  function closeDrawer(shouldReturnFocus) {
    if (!drawerOpen) return;
    drawerOpen = false;
    side.classList.remove('open');
    drawer.removeAttribute('role');
    drawer.removeAttribute('aria-modal');
    drawer.removeAttribute('data-window-open');
    drawer.removeAttribute('aria-labelledby');
    root.classList.remove('drawer-open'); root.classList.remove('has-open-layer');
    releasePhoneLayer();
    servB.setAttribute('aria-expanded', 'false');
    if (shouldReturnFocus) servB.focus();
  }
  servB.addEventListener('click', function () { if (drawerOpen) closeDrawer(true); else openDrawer(false); });


  function openSearch() {
    if (!narrow.matches) { find.focus(); return; }
    if (drawerOpen) closeDrawer(false);
    searchOpen = true;
    search.setAttribute('data-window-open', '');
    search.classList.add('open'); root.classList.add('has-open-layer');
    holdPhoneLayer(search);
    searchOpenB.setAttribute('aria-expanded', 'true');
    find.focus();
  }
  function closeSearch(shouldReturnFocus) {
    if (!searchOpen) return;
    searchOpen = false;
    search.removeAttribute('data-window-open');
    search.classList.remove('open'); root.classList.remove('has-open-layer');
    releasePhoneLayer();
    searchOpenB.setAttribute('aria-expanded', 'false');
    dismissSearchResults();
    if (shouldReturnFocus) searchOpenB.focus();
  }
