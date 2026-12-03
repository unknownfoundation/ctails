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
  var bigLogo = setup && $('.mh-large .mh-logo', setup);
  function twinkle() {
    if (!bigLogo || bigLogo.classList.contains('m-twinkle')) return;
    bigLogo.classList.add('m-twinkle');
    var star = $('.mh-twinkle', bigLogo);
    star.addEventListener('animationend', function () { bigLogo.classList.remove('m-twinkle'); }, { once: true });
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
