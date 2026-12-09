  // The design system's sheet, its one demonstration: Play sets each stage of a motion back to its start, then lets it
  // run to its end (the end is what the page shows without this script). Holds no colour, length or duration: the
  // styles have them all.
  const PLAY = '[data-play]';
  const DEMO = '.mo';
  const STAGE = '.stage';
  const PRESS = 'mv-press';
  const MOVER_YES = '.stage.yes .mover:not(.ghost)';
  const AT_START = 'is-start';
  const SNAP = 'is-snap';

  document.addEventListener('click', (event) => {
    const button = event.target.closest(PLAY);
    if (!button) return;
    const demo = button.closest(DEMO);
    const stages = [...demo.querySelectorAll(STAGE)];
    if (demo.classList.contains(PRESS)) {
      // a press goes down and comes back: both stages go down; when the curved one has arrived, both come back
      const yes = demo.querySelector(MOVER_YES);
      stages.forEach((stage) => stage.classList.add(AT_START));
      yes.addEventListener('transitionend', () => stages.forEach((stage) => stage.classList.remove(AT_START)), { once: true });
      return;
    }
    stages.forEach((stage) => {
      stage.classList.add(SNAP, AT_START);
      // Commit the starting position before enabling its return transition.
      void stage.offsetWidth;
      stage.classList.remove(SNAP);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => stages.forEach((stage) => stage.classList.remove(AT_START))));
  });
