  // A day shown, at once while it is held: the sky (the sun's place, how much of the dated list is still ahead, the
  // night), the date, the tiles and the quarters' plates, Next to go, and the days left and the word of every row's
  // date, each with the step of how soon it is on that day. moveTo() shows a day and settles the list on it.
  const SHARE_DIGITS = 4;   // the share and its root are written to this many decimals, the night to NIGHT_DIGITS
  const NIGHT_DIGITS = 3;
  const NIGHT_MARK = 0.5;   // from this much night on, the page is dressed for the night (data-night)
  function show(index) {
    let next = 0;
    for (const d of dated) {
      const left = d.end - index;
      // the days left to an entry are counted here alone, for Next to go and for its row, so the two never differ
      if (d.days) d.days.textContent = daysWords(left);
      d.el.dataset.soon = soonOn(index, d.end);
      if (d.label) { d.label.textContent = left <= 0 ? words.ended : words.ends; d.label.dataset.label = left <= 0 ? words.keys.ended : words.keys.ends; }
      if (!d.isNext) continue;
      const on = left > 0 && next < words.next; d.el.hidden = !on; if (on) next++;
    }
    updateRetirementQuestions(index);
    nextNone.hidden = next > 0;

    const ahead = ends.filter((e) => e > index).length;
    const gone = ends.length - ahead;
    for (const c of cells) {
      const passed = c.g.last <= index;
      // a period the day has reached says "ended in" and counts what ended in it, from the day of the check (the first
      // period) or from its own first day; one still ahead counts what ends after the day
      const countedFrom = passed ? (c.g.i === 0 ? checkedIndex : -1) : index;
      const n = ends.filter((e) => e > countedFrom && inGroup(e, c.g)).length;
      c.el.toggleAttribute("data-passed", passed);
      c.el.dataset.soon = periodSoonOn(c.g, index);
      c.verb.textContent = passed ? words.periodEnded : words.periodEnds;
      c.verb.dataset.label = passed ? words.keys.periodEnded : words.keys.periodEnds;
      setCount(c.n, n);
      // before the day of the check the first group reaches back to the chosen date, and says so
      if (c.g.i === 0) firstLabel(c.when, Math.min(index, checkedIndex), c.g.last, c.ownWhen);
    }
    for (const c of countSet) setCount(c, gone);
    for (const plate of periodPlates) plate.el.dataset.soon = periodSoonOn(plate.g, index);

    const share = ends.length ? ahead / ends.length : 0;
    const night = Math.min(1, Math.max(0, (words.nightShare - share) / words.nightShare));
    root.style.setProperty("--now-t", Math.min(1, Math.max(0, index / span)).toFixed(SHARE_DIGITS));
    root.style.setProperty("--share", share.toFixed(SHARE_DIGITS));
    root.style.setProperty("--rise-f", Math.sqrt(share).toFixed(SHARE_DIGITS));
    root.style.setProperty("--night", night.toFixed(NIGHT_DIGITS));
    root.toggleAttribute("data-dark", ahead === 0);
    root.toggleAttribute("data-night", night >= NIGHT_MARK);

    const text = format(index);
    const day = isoOf(index);
    for (const t of nowTexts) {
      t.textContent = text;
      t.dateTime = day;
      if (t.parentElement.dataset.label === "tile.by") t.parentElement.dataset.labelFill = JSON.stringify({ date: { day } });
    }
    root.toggleAttribute("data-moved", index !== checkedIndex);
    input.setAttribute("aria-valuetext", text);
    backButton.disabled = index === checkedIndex;
  }
  function moveTo(index) { input.value = String(index); show(index); settleList(index); }

