  // ---------- the game's own entrance, two beats ----------
  // beat one, arriving at "Choose a game" (no curtain): the page's own firs grow out of the
  // ground, the farther ones first, and then stand; the cards can be pressed at once. Each group of firs (the phone's
  // band, the foot's row, the two groves) grows once, when it is first in sight: at opening if the window shows it,
  // else when the page is scrolled to it (in a laptop's window the foot's row stands under the fold)
  function grow() {
    if (!setup) return;
    var groups = $$('.fband, .frow, .fside', setup);
    function start(g) {
      g.classList.add('m-grow');
      window.setTimeout(function () { g.classList.remove('m-grow'); }, ms('--dur-grow'));
    }
    if (!('IntersectionObserver' in window)) { groups.forEach(start); return; }
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); start(e.target); } });
    });
    groups.forEach(function (g) { seen.observe(g); });
  }
  // a logo outside a link replays its star on a press (one inside a link leaves the page)
  if (setup) $$('.mh-logo:not(a .mh-logo)').forEach(logo => logo.addEventListener('click', () => twinkle(logo)));
  // with no logo named, the page's opening replays the catalogue's large one
  function twinkle(logo = setup && $('.mh-large .mh-logo', setup)) {
    if (!logo) return;
    // as on the family's other logos, a press while the star still plays starts nothing
    if (logo.classList.contains('m-twinkle')) return;
    const star=$('.mh-twinkle',logo);
    logo.classList.add('m-twinkle');
    const animation=star.getAnimations()[0];
    if (!animation) logo.classList.remove('m-twinkle');
    else {
      const idle=() => logo.classList.remove('m-twinkle');
      animation.finished.then(idle,idle);
    }
  }
  // beat two, "Start the game": the clearing is dark, the lantern lights (its sound, `lantern`, in sound.js), its light
  // widens over the stump, under the cards and the seats, as the dark lifts and the creatures' eyes open; then
  // the opening hand is dealt.
  async function lightUp() {
    table.classList.remove('m-lit');
    table.classList.add('m-light');
    try {
      await trackMotion(table,[],{duration:ms('--lit-at')}).finished;
      table.classList.add('m-lit');
      if (soundOn) play('lantern');
      const lights=$$('.dark,.rays',table).flatMap(element=>element.getAnimations());
      await Promise.all(lights.map(animation=>trackTableAnimation(animation).finished));
    } finally {
      table.classList.remove('m-light','m-lit');
    }
  }
