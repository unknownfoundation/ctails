  // ---------- the keys of an open layer (the dialog, the phone's drawer, the phone's search view): Esc closes it, Tab
  // stays inside it; with none open, Esc in the search field clears it ----------
  // Results move between columns. Change only the Tab transitions crossing the result group,
  // leaving Clear, Close and every sidebar link reachable in both directions.
  function handleSearchResultTab(keyEvent) {
    if (keyEvent.key !== 'Tab' || !find.value.trim()) return false;
    var links = $$(LINK, drop);
    if (!links.length) return false;
    var stops = $$('a[href], button, input, summary, [tabindex="0"]', searchOpen ? search : d)
      .filter(element => element.tabIndex >= 0 && !element.disabled && !element.closest(INERT) && element.getClientRects().length);
    if (searchOpen) stops.push(...familyNotices.controls());
    var ordered = stops.filter(element => !drop.contains(element));
    ordered.splice(ordered.indexOf(find) + 1, 0, ...links);
    var focusIndex = ordered.indexOf(d.activeElement);
    if (focusIndex < 0) return false;
    var direction = keyEvent.shiftKey ? -1 : 1;
    var next = focusIndex + direction;
    if (searchOpen) next = (next + ordered.length) % ordered.length;
    var target = ordered[next];
    if (!target || target === stops[stops.indexOf(d.activeElement) + direction]) return false;
    keyEvent.preventDefault(); target.focus(); return true;
  }

  onFamilyLayer(function () {
    if (drawerOpen) { closeDrawer(true); return true; }
    if (searchOpen) { closeSearch(true); return true; }
    if (d.activeElement === find && find.value) { clearSearch(); return true; }
    return false;
  });

  onKeyboardFocus(function (event) {
    if (about.open) return;
    if (drawerOpen) { trap(event, drawer); return; }
    if (!handleSearchResultTab(event) && searchOpen) trap(event, search);
  });
