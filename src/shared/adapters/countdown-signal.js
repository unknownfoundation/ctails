  // ---------- the family's time: the signal a countdown is at, the nearest of its signal times (in seconds, the
  // nearest to the end first) that the time left has reached, or none (undefined) while it is above them all. A part
  // of a site's script (its build.json), before the parts that run a clock ----------
  const signalAt = (left, ats) => ats.find((at) => left <= at);
