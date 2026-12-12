  // The selected day fixes which dated records and counts the register reads.
  function projectDay(index) {
    const { nextIds, periodCounts } = resolveRegisterOnDay({
      entries: entryRecords, versions: versionRecords, periods: groups,
      checkedDay: checkedIndex, day: index, nextLimit: words.next,
    });
    const nextRows = new Set(nextIds);
    const annotations = dated.map(binding => {
      const left = binding.end - index;
      const urgency = soonOn(index, binding.end);
      const isEnded = resolveDatedEntryGroup(binding.end, index) === GROUP_GONE;
      const isVisible = binding.isNext && nextRows.has(binding.id);
      return { binding, daysText: daysWords(left), urgency, labelText: isEnded ? words.ended : words.ends, labelKey: isEnded ? words.keys.ended : words.keys.ends, isVisible };
    });
    const tiles = cells.map(binding => {
      const passed = binding.g.last <= index;
      return { binding, passed, count: periodCounts.get(binding.g.id), urgency: periodSoonOn(binding.g, index) };
    });
    const ahead = ends.filter(end => end > index).length;
    return {
      annotations, tiles, nextCount: nextRows.size, ahead, gone: ends.length - ahead,
      scene: calculateDayScene(ahead, ends.length, words.nightShare),
      plateUrgencies: periodPlates.map(binding => ({ binding, urgency: periodSoonOn(binding.g, index) })),
    };
  }
