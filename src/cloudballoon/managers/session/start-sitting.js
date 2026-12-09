  // Report repeats keep the previous questions for the next draw.
  function begin(requestedLength) {
    const offer = preference.open(capacity);
    const length = requestedLength ?? offer.length;
    if (!activeParts.length || !length) return;
    random = seeded(crypto.getRandomValues(new Uint32Array(1))[0]);
    const areaOrder = getAreaIds(row.dataset.area);
    const histories = Object.fromEntries(areaOrder.map(id => [id, historyManager.answered(id)]));
    const previous = requestedLength === undefined ? [] : sitting.questions.map(question => question.id);
    const draw = drawQuestions({ areas: activeParts, scope: row.dataset.area, length, histories, previous, areaOrder, random });
    if (draw.areasRestarted.length) put($('.restart-say'), 'question.allAnswered');
    if (dialog) closeDialog(false);
    isReviewClockHeld = false;
    pendingSignals.length = 0;
    $(SIGNAL_LOG).replaceChildren();
    const transition = start({ ...draw, sittingId: ++sittingNumber, scope: row.dataset.area, rules: RULES,
      signalAt, seconds: offer.durationMs / MS_PER_SECOND, at: performance.now(), visible: clockAvailable() });
    document.title = say('site.quizTitle', { quiz: row.dataset.name, site: say('site.name') });
    consume(transition);
  }
