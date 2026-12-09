  // Review addresses use the review length, or the area's first offer for a drawn example, without recording answers.
  const dialogAt = params.get(PARAM.dialog);
  const REVIEW_STEPS_MAX = 30;
  const REVIEW_POSITIONS = { wrong140: 4, picktwo: 6 };
  const THIRD = 3;
  const REVIEW_STATES = ['question', 'right', 'wrong', 'wrong140', 'late', 'end', 'summit'];
  const requestedSeconds = Number(params.get(PARAM.time));
  function findReviewQuestion(questions) {
    const example = catalogue.reviewCases[frozen];
    if (example) {
      const question = questions.find(candidate => candidate.id === example.id);
      if (!question) throw new Error('Review question missing: ' + example.id);
      return question;
    }
    if (frozen !== 'wrong140') return null;
    return [...questions].sort((first, second) => measureLongestWrongStatement(second) - measureLongestWrongStatement(first))[0] ?? null;
  }
  function measureLongestWrongStatement(question) {
    return Math.max(0, ...question.choices.filter(choice => !choice.is_right).map(choice => choice.statement?.text?.length ?? 0));
  }
  function applyReview(input) {
    sitting = step(sitting, { ...inputTag(), at: sitting.lastAt, ...input }).state;
  }
  function answerReview(isRight, wrongChoice) {
    const question = controls(sitting).question;
    const correct = selectCorrectChoices(question);
    const picks = isRight ? correct : [wrongChoice ?? question.choices.find(choice => !choice.is_right), ...correct.slice(1)];
    for (const choice of picks) applyReview({ type: 'pick', choice: choice.id });
    if (picks.length > 1) applyReview({ type: 'confirm' });
  }
  function openReview() {
    closeDialog(false);
    const candidates = activeParts.flatMap(part => part.questions);
    const requested = Number(params.get(PARAM.steps));
    const hasDrawnExample = Boolean(catalogue.reviewCases[frozen] && frozen !== 'picktwo');
    const defaultLength = hasDrawnExample || (row.dataset.area === 'all' && params.has(PARAM.signal)) ? preference.open(capacity).length : catalogue.review.length;
    const length = Math.min(candidates.length, Number.isInteger(requested) && requested >= 2 && requested <= REVIEW_STEPS_MAX ? requested : defaultLength);
    const position = Math.min(length, Math.max(1, Math.trunc(Number(params.get(PARAM.q))) ||
      (REVIEW_POSITIONS[frozen] ?? THIRD)));
    const special = findReviewQuestion(candidates);
    const singles = candidates.filter(question => question !== special && selectCorrectChoices(question).length === 1);
    const questions = [...singles, ...candidates.filter(question => question !== special && !singles.includes(question))].slice(0, special ? length - 1 : length);
    if (special) questions.splice(position - 1, 0, special);
    random = seeded(0);
    const choiceOrders = Object.fromEntries(questions.map(question => [question.id, question.choices.map(choice => choice.id)]));
    const signal = Number(params.get(PARAM.signal));
    const duration = preference.open(capacity).durationMs;
    const remaining = RULES.signals.some(item => item.at === signal) ? Math.min(duration, signal * MS_PER_SECOND) : duration;
    isReviewClockHeld = true;
    const now = performance.now();
    const shownAt = frozen === 'late' ? now - remaining : now;
    sitting = start({ sittingId: ++sittingNumber, scope: row.dataset.area, questions, choiceOrders,
      rules: RULES, signalAt, seconds: duration / MS_PER_SECOND, at: shownAt - (duration - remaining) }).state;
    reviewSittingId = sitting.sittingId;
    const isEnding = frozen === 'end' || frozen === 'summit';
    for (let index = 0; index < (isEnding ? length : position - 1); index++) {
      answerReview(isEnding ? frozen === 'summit' || !catalogue.review.misses.includes(index) : params.has(PARAM.clean) || index !== 1);
      applyReview({ type: 'next' });
    }
    document.title = say('site.quizTitle', { quiz: row.dataset.name, site: say('site.name') });
    if (isEnding) { showEnd(report(sitting), true); return; }
    applyReview({ type: 'tick', at: shownAt });
    showQuestion(true);
    const question = controls(sitting).question;
    if (['right', 'wrong', 'wrong140', 'statements', 'evidence', 'paired-evidence', 'paired-services', 'sources'].includes(frozen)) {
      const longestWrong = frozen === 'wrong140' && question.choices.find(choice => !choice.is_right && (choice.statement?.text?.length ?? 0) === measureLongestWrongStatement(question));
      answerReview(['right', 'paired-evidence', 'paired-services', 'sources'].includes(frozen), longestWrong || undefined);
      showVerdict(sitting.results[question.id], true);
    } else if (frozen === 'late') {
      consume(step(sitting, { ...inputTag(), type: 'tick', at: now }), true);
    } else if ((['picktwo', 'sentencepair', 'longest-pair', 'longstem'].includes(frozen)) && controls(sitting).required > 1) {
      applyReview({ type: 'pick', choice: question.choices.find(choice => choice.is_right).id });
      if (params.get(PARAM.picked) !== '1') applyReview({ type: 'pick', choice: question.choices.find(choice => !choice.is_right).id });
      drawPicks();
    }
    applyReview({ type: 'visibility', visible: false });
    if (dialogAt === 'away') { isAway = true; syncClock(); }
    if (dialogAt === 'leave') openLeave($('.mh-small a', liveCard));
    if (sitting.phase === 'question' && signal) {
      syncClock();
      const due = RULES.signals.find(item => item.at === signal && sitting.signalsSent.includes(item.signal));
      if (due) announceSignal({ signalId: due.signal, figure: due.figure });
    }
  }
