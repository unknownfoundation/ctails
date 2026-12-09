  // ---------- the large logo: its aerostat rises once when the page opens (the masthead's motion) and again at a press on the logo ----------
  // A press while it moves does nothing; the logo stays a picture, not a control.
  const mhAero = $('.mh-large .mh-aero');
  if (mhAero) {
    mhAero.addEventListener('animationend', () => { mhAero.classList.add('is-up'); mhAero.classList.remove('is-again'); });
    mhAero.closest('svg').addEventListener('click', () => {
      if (mhAero.classList.contains('is-up') && !mhAero.classList.contains('is-again')) mhAero.classList.add('is-again');
    });
  }
