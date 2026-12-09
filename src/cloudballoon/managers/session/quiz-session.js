  // Translates game events into one card, the clock, verdict, report and their sounds.
  const list = $('.questions');
  bindWrappedSelection(document, window, list);
  const shell = qs[0].cloneNode(true);
  list.replaceChildren();
  let sitting = null, liveCard = null, random = null;
  let servicesInPlay = {}, activeParts = [], isReviewClockHeld = false, sittingNumber = 0;
  let reviewSittingId = null;
  const inputTag = () => ({ sittingId: sitting.sittingId, round: sitting.round, id: sitting.order[sitting.index] });
  function dispatch(input) {
    if (!sitting) return;
    const at = performance.now();
    if (isReviewClockHeld) {
      isReviewClockHeld = false;
      sitting = step(sitting, { ...inputTag(), type: 'visibility', visible: clockAvailable(), at }).state;
      runClock();
    }
    consume(step(sitting, { ...inputTag(), at, ...input }));
  }
  onFamilyMainAction(() => {
    if (world.dataset.state === 'end' || world.dataset.state === 'summit') return findFamilyMainAction(end);
    return liveCard?.querySelector(`:is(${NEXT}, ${CONFIRM_TWO}):not([hidden])`);
  });

  const rays = bindScoreFlightEndings();
  function consume(transition, isQuiet = false) {
    sitting = transition.state;
    const departure = transition.events.find(event => event.type === 'left');
    if (departure) { stopClock(); location.href = departure.destination; return; }
    for (const event of transition.events) {
      switch (event.type) {
        case 'started':
        case 'retryStarted': break; // questionOpened draws the first card of either round.
        case 'answered':
          if (!isQuiet && event.right && sitting.sittingId !== reviewSittingId) historyManager.add(event.area, event.id);
          break;
        case 'questionOpened': showQuestion(isQuiet); break;
        case 'picksChanged': drawPicks(); break;
        case 'timeSignal':
          if (!isQuiet) announceSignal(event);
          break;
        case 'timeUp': if (!isQuiet) sound.play('late'); break;
        case 'verdict': showVerdict(event, isQuiet); break;
        case 'ended': showEnd(event, isQuiet); break;
        case 'againAsked': begin(event.n); break;
        default: throw new Error('Unknown quiz event ' + event.type);
      }
    }
    if (sitting?.phase === 'question') drawTimer();
  }
  document.addEventListener('visibilitychange', () => {
    if (sitting?.phase !== 'question') return;
    if (document.hidden) isAway = true;
    syncClock();
    if (sitting.phase !== 'question') isAway = false;
  });
  $('.retry', end).addEventListener('click', () => {
    const missed = report(sitting).missed.map(miss => sitting.questions.find(question => question.id === miss.id));
    dispatch({ type: 'retry', choiceOrders: shuffleChoices(missed, random) });
  });
  $$('.again', end).forEach(button => button.addEventListener('click', () => dispatch({ type: 'again' })));
  function returnToQuizHome(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    stopClock(); sitting = null; liveCard = null; activeParts = [];
    world.dataset.state = 'home'; world.style.setProperty('--h', 0); world.dataset.h = 0;
    world.classList.remove('ending', 'landing', 'sun-right', 'sun-wrong');
    document.title = say('site.name');
    window.scrollTo({ top: 0 }); $('#home-h').focus({ preventScroll: true });
  }
  for (const link of $$('.other-quizzes, .mh-small a', end)) {
    link.addEventListener('click', returnToQuizHome);
  }
