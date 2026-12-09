  // Each group grows once when it first enters view. The catalogue controls remain available during the entrance.
  function grow() {
    if (!setup) return;
    var groups = $$('.fband, .frow, .forest-side', setup);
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
