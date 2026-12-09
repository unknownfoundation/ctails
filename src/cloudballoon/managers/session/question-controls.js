  // Live choices retain the tag of their original sitting and question.
  function drawPicks() {
    const { required, canConfirm, hasAllPicks, picksLeft } = controls(sitting);
    const confirm = $(CONFIRM_TWO, liveCard);
    confirm.hidden = required === 1;
    confirm.setAttribute('aria-disabled', String(!canConfirm));
    // the action's own name says why it cannot be pressed yet: how many picks are still to make
    if (canConfirm) put($(CONFIRM_WORD, liveCard), 'common.confirm');
    else put($(CONFIRM_WORD, liveCard), 'question.confirmWaiting', { n: picksLeft });
    for (const button of $$(CHOICE, liveCard)) {
      const isPicked = sitting.picks.includes(button.dataset.choice);
      button.dataset.state = isPicked ? 'picked' : 'rest';
      button.setAttribute('aria-checked', String(isPicked));
      // with every pick made, a choice not picked cannot be pressed: a third pick never replaces an earlier one
      const isCapped = hasAllPicks && !isPicked;
      button.disabled = isCapped;
      button.classList.toggle('is-capped', isCapped);

    }
  }
  function activeQuestionView(question, verdict = null) {
    return questionView({ question, order: sitting.choiceOrders[question.id], services: servicesInPlay, say, escape: escapeHtml,
      renderFace: choiceFace, render: renderSourceLinks, verdict });
  }
  function drawQuestionCard({ question, position, roundLength, endsRound }) {
    liveCard = shell.cloneNode(true);
    liveCard.classList.add('is-current');
    liveCard.dataset.question = question.id;
    const view = activeQuestionView(question);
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
  }
  function bindQuestionInput(card, tag) {
    card.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.matches(CHOICE)) {
        const selection = getSelection();
        if (event.detail && String(selection).length && button.contains(selection.anchorNode)) return;
        dispatch({ ...tag, type: 'pick', choice: button.dataset.choice });
      } else if (button.matches(CONFIRM_TWO)) dispatch({ ...tag, type: 'confirm' });
      else if (button.matches(NEXT)) dispatch({ ...tag, type: 'next' });
    });
  }
  function showQuestion(isQuiet) {
    const model = controls(sitting);
    const tag = inputTag();
    drawQuestionCard(model);
    bindQuestionInput(liveCard, tag);
    list.replaceChildren(liveCard);
    world.dataset.state = 'question'; world.classList.remove('ending');
    drawPicks(); drawTimer(); setScore();
    if (!isQuiet) { land(); window.scrollTo({ top: 0 }); $(STEM, liveCard).focus({ preventScroll: true }); }
    if (!isReviewClockHeld) runClock();
  }
