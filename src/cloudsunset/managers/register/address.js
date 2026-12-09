  // The state an address asks for: ?at=YYYY-MM or ?at=YYYY-MM-DD moves the day (dayOf() also reads ?walk, in the
  // entrance), and #<id> opens that entry and the year it may stand in. ?q is the search's, ?dialog=about the dialog's,
  // ?peck the heron's.
  const dayOf = (value) => parseDayParameter(value, { start, span });
  // the page opens at the day of the check, or at the day the address asks for
  const at = dayOf(new URLSearchParams(location.search).get(PARAM.at));
  input.value = String(at ?? checkedIndex);

  // Public fragment aliases resolve to the register entry ID.
  function openFromHash() {
    const asked = readFragmentId(location.hash);
    const el = asked && document.getElementById(words.anchors[asked] ?? asked);
    if (!el || !el.classList.contains("row")) { entryContext.hidden = true; return; }
    if (el.parentElement.hidden) clearFilter();
    revealEntryParents(el);
    setOpen(el, true, false);
    showEntryContext(el);
    el.scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", openFromHash);

