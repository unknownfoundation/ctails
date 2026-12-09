  // ---------- the family's clock figure: whole seconds as a timer shows them, minutes and two figures of seconds
  // (125 → "2:05"). A part of a site's script (its build.json), before the parts that show a time ----------
  const CLOCK_MINUTE = 60;
  const CLOCK_SECOND_FIGURES = 2;
  const clockFigure = (s) => `${Math.floor(s / CLOCK_MINUTE)}:${String(s % CLOCK_MINUTE).padStart(CLOCK_SECOND_FIGURES, '0')}`;
