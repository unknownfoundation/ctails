  // On release the register gives the dated rows their order. Move the existing nodes so open cards and their controls survive.
  const entryGroups = [...subs, ...goneYears];
  const entryRecords = entryGroups.flatMap((sub) => sub.records);
  const versionRecords = versionSubs.flatMap((sub) => sub.records);
  const registerRows = new Map([...entryRecords, ...versionRecords].map((record) => [record.id, record]));
  const versionsAhead = versionSubs.find((s) => s.sec.id === "versions-ahead");
  const versionsNone = document.getElementById("versions-none");
  const versionYears = versionSubs.filter((s) => s.sec.dataset.year);
  // the first quarter's label, and its own as the build wrote it
  const firstWhen = subs.length ? subs[0].sec.querySelector(SUB_WHEN) : null;
  const firstOwnWhen = firstWhen ? firstWhen.innerHTML : "";
  let entryOrder = JSON.stringify([...entryGroups.map((sub) => sub.records.map((record) => record.id)), []]);

  // each sub-group holds the rows given, in their order; one that holds none stands out of sight
  function fill(sub, ids) {
    sub.list.append(...ids.map((id) => registerRows.get(id).li));
    sub.sec.toggleAttribute("data-notime", ids.length === 0);
  }

  function settleVersions(index, versionsByGroup) {
    const ahead = versionsByGroup.get(versionsAhead.sec.id);
    fill(versionsAhead, ahead);
    versionsNone.toggleAttribute("data-notime", ahead.length > 0);
    for (const sub of versionYears) fill(sub, versionsByGroup.get(sub.sec.id));
    const { count, firstEnd, lastEnd } = summarizeAheadVersions(ahead.map(id => registerRows.get(id).end));
    if (!count) return;
    versionsAhead.sec.querySelector(SUB_WHEN).textContent = monthRange(firstEnd, lastEnd);
    versionsAhead.sec.dataset.soon = soonOn(index, firstEnd);
  }

  function settleList(index) {
    const addressed = entryContext.hidden ? null : entryContext.closest(ROW);
    const previousGroup = addressed?.closest(SUB_GROUP);
    const active = document.activeElement;
    const keepFocus = addressed && active && addressed.contains(active);
    const { entriesByGroup, versionsByGroup } = resolveRegisterOnDay({
      entries: entryRecords, versions: versionRecords, periods: groups,
      checkedDay: checkedIndex, day: index, nextLimit: words.next,
    });
    const groupsInOrder = entryGroups.map((sub) => entriesByGroup.get(sub.sec.id));
    const passed = entriesByGroup.get("gone-by");
    const order = JSON.stringify([...groupsInOrder, passed]);
    if (order !== entryOrder) {
      entryOrder = order;
      entryGroups.forEach((sub, i) => { fill(sub, groupsInOrder[i]); });
      goneByList.append(...passed.map((id) => registerRows.get(id).li));
    }
    if (subs.length) firstLabel(firstWhen, Math.min(index, checkedIndex), groups[0].last, firstOwnWhen);
    goneBy.hidden = passed.length === 0;
    if (!passed.length) goneBy.open = false;
    goneByWords.textContent = fillWord(words.goneBy, { date: format(index), count: passed.length });
    settleVersions(index, versionsByGroup);
    if (q.value) filter(q.value, false);
    else recount();
    if (addressed) {
      writeEntryContext(addressed.closest(SECTION));
      const restoreFocus = keepFocus && active !== document.activeElement;
      if ((addressed.closest(SUB_GROUP) !== previousGroup || restoreFocus) && !addressed.closest("[hidden]")) {
        revealEntryParents(addressed);
        if (restoreFocus) active.focus({ preventScroll: true });
      }
    }
  }
