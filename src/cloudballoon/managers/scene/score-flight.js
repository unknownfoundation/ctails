  // Score changes drive the same scene in questions, verdicts and reports.
  function land() {
    world.classList.remove('landing'); world.getBoundingClientRect(); world.classList.add('landing');
  }
  function animateSunVerdict(isRight) {
    world.classList.remove('sun-right', 'sun-wrong'); world.getBoundingClientRect();
    world.classList.add(isRight ? 'sun-right' : 'sun-wrong');
  }
  function setScore() {
    world.style.setProperty('--h', sitting.height);
    world.dataset.h = sitting.height;
    world.dataset.steps = sitting.questions.length;
    world.style.setProperty('--steps', sitting.questions.length);
    const { right } = report(sitting);
    $$('.question-right, .flag-n').forEach(element => { put(element, 'question.right', { n: right }); });
  }
  function bindScoreFlightEndings() {
    const rays = $('.rays');
    rays.addEventListener('animationend', () => world.classList.remove('sun-right'));
    $('.pass').addEventListener('animationend', () => world.classList.remove('sun-wrong'));
    $('.flag-cloth').addEventListener('animationend', () => world.classList.remove('ending'));
    $('main').addEventListener('animationend', event => { if (event.animationName === 'land') world.classList.remove('landing'); });
    return rays;
  }
