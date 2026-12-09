  // The entrance plays once (the sun sinks to its place; the stylesheet's motion); after it, a press may play it again.
  // ?walk=YYYY-MM moves the day there after the entrance: the one played sequence, to watch the sun travel between
  // two days.
  const requestedDayIndex = dayOf(params.get(PARAM.walk));
  const disc = document.querySelector(SUN_DISC);
  const entered = () => {
    root.classList.add("is-entered");
    if (requestedDayIndex !== null) moveTo(requestedDayIndex);
  };
  if (getComputedStyle(disc).animationName === "none") entered(); else disc.addEventListener("animationend", entered, { once: true });

