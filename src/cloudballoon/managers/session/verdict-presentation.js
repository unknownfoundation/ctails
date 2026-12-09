  // A verdict behind a dialog returns focus when the dialog closes.
  const CLIMB_AFTER_NOTES = 3;
  function drawVerdict(event, endsRound, info, view) {
    $(CHOICES, liveCard).innerHTML = view.choices;
    const choiceStateByMark = { 'picked-right': 'right', 'picked-wrong': 'wrong', 'omitted-right': 'answer' };
    for (const button of $$(CHOICE, liveCard)) {
      const choice = info.choices.find(choice => choice.id === button.dataset.choice);
      button.dataset.state = choiceStateByMark[choice.mark] || 'locked';
      button.setAttribute('aria-disabled', 'true');
      button.disabled = false;
      button.classList.remove('is-capped');
      const isPicked = event.pickedIds.includes(choice.id);
      button.setAttribute('aria-checked', String(isPicked));
      if (choice.mark) {
        const mark = document.createElement('span');
        mark.className = 'vh';
        put(mark, choice.mark === 'picked-wrong' ? 'verdict.wrong' : 'verdict.right');
        button.append(mark);
      }
    }
    world.dataset.state = event.outcome === 'right' ? 'right' : 'wrong';
    liveCard.classList.add('has-verdict', 'is-' + event.outcome);
    $(ANSWER, liveCard).open = true;
    $(CONFIRM_TWO, liveCard).hidden = true;
    $(NEXT, liveCard).hidden = false;
    put($(NEXT_WORD, liveCard), endsRound ? 'question.toEnd' : 'question.next');
    $(TIMER, liveCard).hidden = true;
    $('.question-result', liveCard).hidden = false;
    const stem = $(STEM, liveCard);
    stem.setAttribute('aria-describedby', stem.getAttribute('aria-describedby').split(' ')[0]);
  }
  function showVerdict(event, isQuiet) {
    stopClock();
    const { question, endsRound } = controls(sitting);
    const info = evidence(question, event.pickedIds);
    const view = activeQuestionView(question, event);
    drawVerdict(event, endsRound, info, view);
    const isRight = event.outcome === 'right';
    pendingSignals.length = 0;
    $(SIGNAL_LOG).replaceChildren();
    setScore();
    if (!isQuiet) {
      animateSunVerdict(isRight);
      if (event.outcome !== 'late') sound.play(isRight ? 'right' : 'wrong', ms('--snd-note'));
      if (isRight) sound.play('climb', ms('--snd-note') * CLIMB_AFTER_NOTES);
      const heading = $('.verdict-' + event.outcome, liveCard);
      if (dialog) dialogFrom = heading;
      else {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'nearest' });
      }
    }
  }
