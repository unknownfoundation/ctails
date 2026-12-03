  // The phone head and its navigation share one modal boundary while the drawer is open.
  var drawer = $('#drawer');
  var behind = [$('.skip'), main, bar, familyBar, search, foot, ...topbar.children, side].filter(Boolean);
  function holdPhoneLayer(layer) {
    behind.forEach(el => { el.inert = el !== layer && (layer !== drawer || (el !== servB && el !== side)); });
  }
  function releasePhoneLayer() {
    behind.forEach(el => { el.inert = false; });
    side.inert = narrow.matches && !drawerOpen;
  }
  function trap(e, layer) {
    if (e.key !== 'Tab') return;
    const stops = $$('a[href], button:not([disabled]), input, summary', layer)
      .filter(el => !el.closest(INERT) && el.getClientRects().length > 0);
    const first = stops[0], last = stops[stops.length - 1];
    if (!first) return;
    if (!stops.includes(d.activeElement) || (e.shiftKey && d.activeElement === first) ||
        (!e.shiftKey && d.activeElement === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  // the results: under the field in the phone's search view; in the main column, in the cards' place, on a desktop
  function placeDrop() {
    if (narrow.matches) { if (drop.parentNode !== search) search.appendChild(drop); }
    else if (drop.parentNode !== main) main.insertBefore(drop, main.firstChild);
  }
  // the masthead and the field: at the head of the side column on a desktop, the field under the masthead; on a phone
  // the masthead heads the page, the menu's and the search's buttons at its right, and the field is the search view's
  function placeHead() {
    if (narrow.matches) {
      if (mast.parentNode !== mastTop) mastTop.appendChild(mast);
      if (search.parentNode !== app) app.insertBefore(search, drawer);
    } else {
      if (mast.parentNode !== mastSide) mastSide.insertBefore(mast, mastSide.firstChild);
      if (search.parentNode !== slot) slot.appendChild(search);
    }
  }
  function setDrawerMode() {
    if (narrow.matches) {
      side.inert = !drawerOpen;
    } else {
      if (drawerOpen) closeDrawer(false);
      if (searchOpen) closeSearch(false);
      side.inert = false;
    }
    placeHead();
    placeDrop();
  }
  function openDrawer(instant) {
    if (!narrow.matches || drawerOpen) return;
    if (searchOpen) closeSearch(false);
    drawerOpen = true;
    // Pin the exit before the drawer takes focus. A deep link can leave the phone head above the viewport.
    root.style.setProperty('--drawer-head-top', Math.max(0, topbar.getBoundingClientRect().top) + 'px');
    root.style.setProperty('--top-h', topbar.offsetHeight + 'px');
    root.classList.add('drawer-open');
    if (instant) root.classList.add('still');
    side.classList.add('open'); root.classList.add('layer-open');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'services');
    holdPhoneLayer(drawer);
    servB.setAttribute('aria-expanded', 'true');
    side.scrollTop = 0;
    var here = $('a.go[aria-current="page"]', side) || $('.aa.is-current > .go-aa', side);
    if (here) {
      here.scrollIntoView({ block: 'nearest' });
      focusQuiet(here);
    } else servB.focus();
    if (instant) window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { root.classList.remove('still'); }); });
  }
  function closeDrawer(returnFocus) {
    if (!drawerOpen) return;
    drawerOpen = false;
    side.classList.remove('open');
    drawer.removeAttribute('role');
    drawer.removeAttribute('aria-modal');
    drawer.removeAttribute('aria-labelledby');
    root.classList.remove('drawer-open'); root.classList.remove('layer-open');
    releasePhoneLayer();
    servB.setAttribute('aria-expanded', 'false');
    if (returnFocus) servB.focus();
  }
  servB.addEventListener('click', function () { if (drawerOpen) closeDrawer(true); else openDrawer(false); });

