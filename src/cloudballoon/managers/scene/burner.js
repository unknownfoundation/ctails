  // ---------- a press on the aerostat lights its burner: the flame puffs, with its sound, and the aerostat rises a little ----------
  // Each press of one burn carries it a step higher than the last (the step and the tempos are the --puff-* tokens);
  // the flame goes out --puff-hold after the last press, or when the aerostat is out of sight, and it sinks back to its
  // score position. A press on the way down lifts it again.
  function calculateFallShare(height, maximumShare) {
    return Math.min(Math.max(height, 1), maximumShare);
  }
  function calculateBurnLift(from, height, step, streak, growth) {
    return from + height * step * (1 + streak * growth);
  }
  function isAboveVisibleEdge(bottom, edge) {
    return bottom < Math.max(0, edge);
  }
  function prepareBurner(aerostat) {
    const lift = aerostat.parentElement, readTokenNumber = (name) => parseFloat(css.getPropertyValue(name));
    let streak = 0, hold = 0;
    const readLiftHeight = () => { const translation = getComputedStyle(aerostat).translate.split(' '); return translation.length > 1 ? -parseFloat(translation[1]) : 0; };   // px above its place now
    const move = (height, duration, ease) => {
      lift.style.setProperty('--up-duration', duration); lift.style.setProperty('--up-ease', `var(${ease})`);
      lift.style.setProperty('--up', `${height.toFixed(1)}px`);
    };
    // out of sight: above the window, or above the sky's own edge where the sky cuts what leaves it (a phone)
    const isOutOfSight = () => {
      const sky = aerostat.closest('.sky'), clipsOverflow = Boolean(sky && getComputedStyle(sky).overflowY !== 'visible');
      return isAboveVisibleEdge(aerostat.getBoundingClientRect().bottom, clipsOverflow ? sky.getBoundingClientRect().top : 0);
    };
    const returnToScore = () => {
      clearTimeout(hold); streak = 0;
      aerostat.classList.remove('is-puff');
      const fall = readLiftHeight() / aerostat.getBoundingClientRect().height;
      const share = calculateFallShare(fall, readTokenNumber('--puff-fall-most'));
      move(0, `calc(var(--puff-fall) * ${share})`, '--e-in-out');
    };
    aerostat.addEventListener('transitionend', (e) => {
      if (e.propertyName !== 'translate') return;
      if (aerostat.classList.contains('is-puff')) { if (isOutOfSight()) returnToScore(); } else if (readLiftHeight() === 0) lift.classList.remove('is-up');   // home again
    });
    return function burn(height) {
      const from = readLiftHeight();
      lift.classList.add('is-up');
      move(calculateBurnLift(from, height, readTokenNumber('--puff-step'), streak, readTokenNumber('--puff-grow')), 'var(--puff-rise)', '--e-out');
      streak += 1;
      aerostat.classList.add('is-puff'); sound.play('puff');
      clearTimeout(hold); hold = setTimeout(returnToScore, ms('--puff-hold'));
    };
  }
