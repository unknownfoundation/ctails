  // Translates game events into one card, the clock, verdict, report and their sounds.
  const CLIMB_AFTER_NOTES = 3;
  const list = $('.questions');
  bindWrappedSelection(document, window, list);
  const shell = qs[0].cloneNode(true);
  list.replaceChildren();
  let sitting = null, liveCard = null, random = null;
  let servicesInPlay = {}, activeParts = [], reviewClock = false, sittingNumber = 0;
  let reviewSittingId = null;
  const inputTag = () => ({ sittingId: sitting.sittingId, round: sitting.round, id: sitting.order[sitting.index] });
  function dispatch(input) {
    if (!sitting) return;
    const at = performance.now();
    if (reviewClock) {
      reviewClock = false;
      sitting = step(sitting, { ...inputTag(), type: 'visibility', visible: clockAvailable(), at }).state;
      runClock();
    }
    consume(step(sitting, { ...inputTag(), at, ...input }));
  }
  onFamilyMainAction(() => {
    if (world.dataset.state === 'end' || world.dataset.state === 'summit') return findFamilyMainAction(end);
    return liveCard?.querySelector(`:is(${NEXT}, ${CONFIRM_TWO}):not([hidden])`);
  });

  function land() {
    world.classList.remove('landing'); world.getBoundingClientRect(); world.classList.add('landing');
  }
  function sunSays(ok) {
    world.classList.remove('sun-right', 'sun-wrong'); world.getBoundingClientRect();
    world.classList.add(ok ? 'sun-right' : 'sun-wrong');
  }
  const rays = $('.rays');
  rays.addEventListener('animationend', () => world.classList.remove('sun-right'));
  $('.pass').addEventListener('animationend', () => world.classList.remove('sun-wrong'));
  $('.flag-cloth').addEventListener('animationend', () => world.classList.remove('ending'));
  $('main').addEventListener('animationend', e => { if (e.animationName === 'land') world.classList.remove('landing'); });
  function setScore() {
    world.style.setProperty('--h', sitting.height);
    world.dataset.h = sitting.height;
    world.dataset.steps = sitting.questions.length;
    world.style.setProperty('--steps', sitting.questions.length);
    const { right } = report(sitting);
    $$('.question-right, .flag-n').forEach(el => put(el, 'question.right', { n: right }));
  }
  function drawPicks() {
    const { required, canConfirm } = controls(sitting);
    const confirm = $(CONFIRM_TWO, liveCard);
    confirm.hidden = required === 1;
    confirm.setAttribute('aria-disabled', String(!canConfirm));
    // the action's own name says why it cannot be pressed yet: how many picks are still to make
    if (canConfirm) put($(CONFIRM_WORD, liveCard), 'common.confirm');
    else put($(CONFIRM_WORD, liveCard), 'question.confirmWaiting', { n: required - sitting.picks.length });
    const full = required > 1 && sitting.picks.length === required;
    for (const button of $$(CHOICE, liveCard)) {
      const picked = sitting.picks.includes(button.dataset.choice);
      button.dataset.state = picked ? 'picked' : 'rest';
      button.setAttribute('aria-checked', String(picked));
      // with every pick made, a choice not picked cannot be pressed: a third pick never replaces an earlier one
      const capped = full && !picked;
      button.disabled = capped;
      button.classList.toggle('is-capped', capped);

    }
  }
  function showQuestion(quiet) {
    const { question, position, roundLength, endsRound } = controls(sitting);
    const tag = inputTag();
    liveCard = shell.cloneNode(true);
    liveCard.classList.add('is-current');
    liveCard.dataset.question = question.id;
    const view = questionView({ question, order: sitting.choiceOrders[question.id], services: servicesInPlay, say, escape: escapeHtml, renderFace: choiceFace });
    $(STEM, liveCard).innerHTML = view.stem;
    const choices = $(CHOICES, liveCard);
    choices.innerHTML = view.choices;
    choices.setAttribute('role', view.groupRole);
    const pickCount = $('.pick-count', liveCard);
    pickCount.innerHTML = view.pickCount; pickCount.hidden = !view.pickCount;
    put($('.counter', liveCard), 'question.counter', { n: position, m: roundLength });
    put($(NEXT_WORD, liveCard), endsRound ? 'question.toEnd' : 'question.next');
    $(ANSWER, liveCard).open = false;
    $('.static-answer', liveCard).remove();
    $$('button', liveCard).forEach(button => { button.disabled = false; });
    liveCard.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.matches(CHOICE)) {
        const selection = getSelection();
        if (event.detail && String(selection).length && button.contains(selection.anchorNode)) return;
        dispatch({ ...tag, type: 'pick', choice: button.dataset.choice });
      } else if (button.matches(CONFIRM_TWO)) dispatch({ ...tag, type: 'confirm' });
      else if (button.matches(NEXT)) dispatch({ ...tag, type: 'next' });
    });
    list.replaceChildren(liveCard);
    world.dataset.state = 'question'; world.classList.remove('ending');
    drawPicks(); drawTimer(); setScore();
    if (!quiet) { land(); window.scrollTo({ top: 0 }); $(STEM, liveCard).focus({ preventScroll: true }); }
    if (!reviewClock) runClock();
  }
  function showVerdict(event, quiet) {
    stopClock();
    const { question, endsRound } = controls(sitting);
    const info = evidence(question, event.pickedIds);
    const order = sitting.choiceOrders[question.id];
    const view = questionView({ question, order, services: servicesInPlay, say, escape: escapeHtml, renderFace: choiceFace,
      render: renderSourceLinks, verdictPicks: event.pickedIds });
    $(CHOICES, liveCard).innerHTML = view.choices;
    const classOf = { 'picked-right': 'right', 'picked-wrong': 'wrong', 'omitted-right': 'answer' };
    for (const button of $$(CHOICE, liveCard)) {
      const choice = info.choices.find(c => c.id === button.dataset.choice);
      button.dataset.state = classOf[choice.mark] || 'locked';
      button.setAttribute('aria-disabled', 'true');
      button.disabled = false;
      button.classList.remove('is-capped');
      const picked = event.pickedIds.includes(choice.id);
      button.setAttribute('aria-checked', String(picked));
      if (choice.mark) {
        const mark = document.createElement('span');
        mark.className = 'vh';
        put(mark, choice.mark === 'picked-wrong' ? 'verdict.wrong' : 'verdict.right');
        button.append(mark);
      }
    }
    const right = event.outcome === 'right';
    world.dataset.state = right ? 'right' : 'wrong';
    liveCard.classList.add('has-verdict', 'is-' + event.outcome);
    $(ANSWER, liveCard).open = true;
    $(CONFIRM_TWO, liveCard).hidden = true;
    $(NEXT, liveCard).hidden = false;
    put($(NEXT_WORD, liveCard), endsRound ? 'question.toEnd' : 'question.next');
    $(TIMER, liveCard).hidden = true;
    $('.question-result', liveCard).hidden = false;
    const stem = $(STEM, liveCard);
    stem.setAttribute('aria-describedby', stem.getAttribute('aria-describedby').split(' ')[0]);
    pendingSignals.length = 0;
    $(SIGNAL_LOG).replaceChildren();
    setScore();
    if (!quiet) {
      sunSays(right);
      if (event.outcome !== 'late') sound.play(right ? 'right' : 'wrong', ms('--snd-note'));
      if (right) sound.play('climb', ms('--snd-note') * CLIMB_AFTER_NOTES);
      const heading = $('.verdict-' + event.outcome, liveCard);
      if (dialog) dialogFrom = heading;
      else {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  function showEnd(result, quiet) {
    stopClock(); list.replaceChildren();
    world.dataset.state = result.summit ? 'summit' : 'end';
    end.setAttribute('aria-labelledby', result.summit ? 'summit-h' : 'end-h');
    const view = reportView({ result, questions: sitting.questions, services: servicesInPlay, say, word: say, render: renderSourceLinks, escape: escapeHtml });
    $('.missed', end).innerHTML = view.missed;
    $$('.e-up', end).forEach(el => put(el, 'end.right', { count: result.right }));
    put($('.e-miss', end), 'end.review', { count: result.missed.length });
    setScore();
    if (!quiet) {
      world.classList.add('ending');
      if (result.summit) sound.play('summit', ms('--snd-note'));
      window.scrollTo({ top: 0 }); $(result.summit ? '#summit-h' : '#end-h').focus({ preventScroll: true });
    }
  }
  function consume(transition, quiet = false) {
    sitting = transition.state;
    const departure = transition.events.find(event => event.type === 'left');
    if (departure) { stopClock(); location.href = departure.destination; return; }
    for (const event of transition.events) {
      switch (event.type) {
        case 'started':
        case 'retryStarted': break; // questionOpened draws the first card of either round.
        case 'answered':
          if (!quiet && event.right && sitting.sittingId !== reviewSittingId) historyManager.add(event.area, event.id);
          break;
        case 'questionOpened': showQuestion(quiet); break;
        case 'picksChanged': drawPicks(); break;
        case 'timeSignal':
          if (!quiet) announceSignal(event);
          break;
        case 'timeUp': if (!quiet) sound.play('late'); break;
        case 'verdict': showVerdict(event, quiet); break;
        case 'ended': showEnd(event, quiet); break;
        case 'againAsked': begin(event.n); break;
        default: throw new Error('Unknown quiz event ' + event.type);
      }
    }
    if (sitting?.phase === 'question') drawTimer();
  }
  document.addEventListener('visibilitychange', () => {
    if (sitting?.phase !== 'question') return;
    if (document.hidden) away = true;
    syncClock();
    if (sitting.phase !== 'question') away = false;
  });
  $('.retry', end).addEventListener('click', () => {
    const missed = report(sitting).missed.map(miss => sitting.questions.find(q => q.id === miss.id));
    dispatch({ type: 'retry', choiceOrders: shuffleChoices(missed, random) });
  });
  $$('.again', end).forEach(button => button.addEventListener('click', () => dispatch({ type: 'again' })));
  for (const link of $$('.other-quizzes, .mh-small a', end)) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      stopClock(); sitting = null; liveCard = null; activeParts = [];
      world.dataset.state = 'home'; world.style.setProperty('--h', 0); world.dataset.h = 0;
      world.classList.remove('ending', 'landing', 'sun-right', 'sun-wrong');
      document.title = say('site.name');
      window.scrollTo({ top: 0 }); $('#home-h').focus({ preventScroll: true });
    });
  }
