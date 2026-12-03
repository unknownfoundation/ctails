  // ---------- a press on the aerostat lights its burner: the flame puffs, with its sound, and the aerostat rises a little ----------
  // Each press of one burn carries it a step higher than the last (the step and the tempos are the --puff-* tokens);
  // the flame goes out --puff-hold after the last press, or when the aerostat is out of sight, and it sinks back to its
  // score position. A press on the way down lifts it again.
  function prepareBurner(aero) {
    const lift = aero.parentElement, num = (name) => parseFloat(css.getPropertyValue(name));
    let streak = 0, hold = 0;
    const at = () => { const t = getComputedStyle(aero).translate.split(' '); return t.length > 1 ? -parseFloat(t[1]) : 0; };   // px above its place now
    const move = (up, duration, ease) => {
      lift.style.setProperty('--up-duration', duration); lift.style.setProperty('--up-ease', `var(${ease})`);
      lift.style.setProperty('--up', `${up.toFixed(1)}px`);
    };
    // out of sight: above the window, or above the sky's own edge where the sky cuts what leaves it (a phone)
    const gone = () => {
      const sky = aero.closest('.sky'), cut = sky && getComputedStyle(sky).overflowY !== 'visible';
      return aero.getBoundingClientRect().bottom < Math.max(0, cut ? sky.getBoundingClientRect().top : 0);
    };
    const down = () => {
      clearTimeout(hold); streak = 0;
      aero.classList.remove('is-puff');
      const fall = at() / aero.getBoundingClientRect().height;
      const share = Math.min(Math.max(fall, 1), num('--puff-fall-most'));
      move(0, `calc(var(--puff-fall) * ${share})`, '--e-in-out');
    };
    aero.addEventListener('transitionend', (e) => {
      if (e.propertyName !== 'translate') return;
      if (aero.classList.contains('is-puff')) { if (gone()) down(); } else if (at() === 0) lift.classList.remove('is-up');   // home again
    });
    return function burn(height) {
      const from = at();
      lift.classList.add('is-up');
      move(from + height * num('--puff-step') * (1 + streak * num('--puff-grow')), 'var(--puff-rise)', '--e-out');
      streak += 1;
      aero.classList.add('is-puff'); sound.play('puff');
      clearTimeout(hold); hold = setTimeout(down, ms('--puff-hold'));
    };
  }
