  // The logo stays a picture and a press during its flight cannot restart it.
  const mastheadAerostat = $('.mh-large .masthead-aerostat');
  if (mastheadAerostat) {
    mastheadAerostat.addEventListener('animationend', () => { mastheadAerostat.classList.add('is-up'); mastheadAerostat.classList.remove('is-again'); });
    mastheadAerostat.closest('svg').addEventListener('click', () => {
      if (mastheadAerostat.classList.contains('is-up') && !mastheadAerostat.classList.contains('is-again')) mastheadAerostat.classList.add('is-again');
    });
  }
