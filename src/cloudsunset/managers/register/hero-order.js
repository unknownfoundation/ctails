  // Only the slider moves with width:
  // wide it comes before the date's plate, as the sun's line is the thing the plate sits under; on a phone the plate
  // comes first, as in the bar.
  const wideHero = matchMedia("(min-width: 64rem)");
  const finder = document.getElementById("finder");
  const orderHero = () => {
    const focused = document.activeElement;
    if (wideHero.matches) dial.prepend(input);
    else dial.append(input);
    if (focused && focused !== document.activeElement) focused.focus({ preventScroll: true });
  };
  if (!wideHero.matches) orderHero();
  wideHero.addEventListener("change", orderHero);
