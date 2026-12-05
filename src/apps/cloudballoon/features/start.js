  // Review addresses use the review length, or the area's first offer for a drawn example, without recording answers.
  const dialogAt = params.get(PARAM.dialog);
  const REVIEW_STEPS_MAX = 30;
  const REVIEW_POSITIONS = { wrong140: 4, picktwo: 6 };
  const THIRD = 3;
  const REVIEW_STATES = ['question', 'right', 'wrong', 'wrong140', 'late', 'end', 'summit'];
  const reviewSeconds = Number(params.get(PARAM.time));
  function reviewQuestion(questions) {
    const example = catalogue.reviewCases[frozen];
    if (example) {
      const question = questions.find(candidate => candidate.id === example.id);
      if (!question) throw new Error('Review question missing: ' + example.id);
      return question;
    }
    if (frozen !== 'wrong140') return null;
    return [...questions].sort((first, second) => longestWrongStatement(second) - longestWrongStatement(first))[0] ?? null;
  }
  function longestWrongStatement(question) {
    return Math.max(0, ...question.choices.filter(choice => !choice.is_right).map(choice => choice.statement?.text?.length ?? 0));
  }
  function applyReview(input) {
    sitting = step(sitting, { ...inputTag(), at: sitting.lastAt, ...input }).state;
  }
  function answerReview(right, wrongChoice) {
    const question = controls(sitting).question;
    const correct = question.choices.filter(c => c.is_right);
    const picks = right ? correct : [wrongChoice ?? question.choices.find(c => !c.is_right), ...correct.slice(1)];
    for (const c of picks) applyReview({ type: 'pick', choice: c.id });
    if (picks.length > 1) applyReview({ type: 'confirm' });
  }
  function openReview() {
    closeDialog(false);
    const candidates = activeParts.flatMap(part => part.questions);
    const requested = Number(params.get(PARAM.steps));
    const drawnExample = catalogue.reviewCases[frozen] && frozen !== 'picktwo';
    const defaultLength = drawnExample || (row.dataset.area === 'all' && params.has(PARAM.signal)) ? preference.open(capacity).length : catalogue.review.length;
    const length = Math.min(candidates.length, Number.isInteger(requested) && requested >= 2 && requested <= REVIEW_STEPS_MAX ? requested : defaultLength);
    const position = Math.min(length, Math.max(1, Math.trunc(Number(params.get(PARAM.q))) ||
      (REVIEW_POSITIONS[frozen] ?? THIRD)));
    const special = reviewQuestion(candidates);
    const singles = candidates.filter(q => q !== special && q.choices.filter(c => c.is_right).length === 1);
    const questions = [...singles, ...candidates.filter(q => q !== special && !singles.includes(q))].slice(0, special ? length - 1 : length);
    if (special) questions.splice(position - 1, 0, special);
    random = seeded(0);
    const choiceOrders = Object.fromEntries(questions.map(q => [q.id, q.choices.map(c => c.id)]));
    const signal = Number(params.get(PARAM.signal));
    const duration = preference.open(capacity).durationMs;
    const remaining = RULES.signals.some(item => item.at === signal) ? Math.min(duration, signal * MS_PER_SECOND) : duration;
    reviewClock = true;
    const now = performance.now();
    const shownAt = frozen === 'late' ? now - remaining : now;
    sitting = start({ sittingId: ++sittingNumber, scope: row.dataset.area, questions, choiceOrders,
      rules: RULES, signalAt, seconds: duration / MS_PER_SECOND, at: shownAt - (duration - remaining) }).state;
    reviewSittingId = sitting.sittingId;
    const ending = frozen === 'end' || frozen === 'summit';
    for (let i = 0; i < (ending ? length : position - 1); i++) {
      answerReview(ending ? frozen === 'summit' || !catalogue.review.misses.includes(i) : params.has(PARAM.clean) || i !== 1);
      applyReview({ type: 'next' });
    }
    document.title = say('site.quizTitle', { quiz: row.dataset.name, site: say('site.name') });
    if (ending) { showEnd(report(sitting), true); return; }
    applyReview({ type: 'tick', at: shownAt });
    showQuestion(true);
    const q = controls(sitting).question;
    if (['right', 'wrong', 'wrong140', 'statements', 'evidence', 'paired-evidence', 'paired-services', 'sources'].includes(frozen)) {
      const longestWrong = frozen === 'wrong140' && q.choices.find(c => !c.is_right && (c.statement?.text?.length ?? 0) === longestWrongStatement(q));
      answerReview(['right', 'paired-evidence', 'paired-services', 'sources'].includes(frozen), longestWrong || undefined);
      showVerdict(sitting.results[q.id], true);
    } else if (frozen === 'late') {
      consume(step(sitting, { ...inputTag(), type: 'tick', at: now }), true);
    } else if ((['picktwo', 'sentencepair', 'longest-pair', 'longstem'].includes(frozen)) && controls(sitting).required > 1) {
      applyReview({ type: 'pick', choice: q.choices.find(c => c.is_right).id });
      if (params.get(PARAM.picked) !== '1') applyReview({ type: 'pick', choice: q.choices.find(c => !c.is_right).id });
      drawPicks();
    }
    applyReview({ type: 'visibility', visible: false });
    if (dialogAt === 'away') { away = true; syncClock(); }
    if (dialogAt === 'leave') openLeave($('.mh-small a', liveCard));
    if (sitting.phase === 'question' && signal) {
      syncClock();
      const due = RULES.signals.find(item => item.at === signal && sitting.signalsSent.includes(item.signal));
      if (due) announceSignal({ signalId: due.signal, figure: due.figure });
    }
  }
  async function startVisit({ retry = false } = {}) {
    if (retry) loading('loading');
    let loaded;
    try {
      loaded = await readCatalogue(rows.map(button => button.dataset.area));
    } catch (error) {
      if (retry) {
        if (dialog === set) loading('failed');
        throw error;
      }
      console.error(error);
      selectSetRow(row);
      if (dialog !== set) openDialog('d-set', row);
      loading('failed');
      showQuestionLoadFailure(startVisit, () => startVisit({ retry: true }));
      for (const button of rows) button.disabled = false;
      return;
    }
    if (dialog === set) closeDialog(false);
    initializeQuizVisit(loaded, frozen === 'setup' ? Number(params.get(PARAM.length)) : undefined);
    if (RULES.time.choices.includes(reviewSeconds)) preference.selectTime(reviewSeconds);
    if (REVIEW_STATES.includes(frozen) || Object.hasOwn(catalogue.reviewCases, frozen)) {
      const example = catalogue.reviewCases[frozen];
      return openSet(example && (!params.has(PARAM.area) || !catalogue.areas[row.dataset.area]?.includes(example.id)) ? rowOf(example.area) : row, { onReady: openReview });
    }
    world.dataset.state = 'home';
    if (dialogAt === 'about') return openAbout();
    if (frozen === 'setup') {
      const sizeAt = Number(params.get(PARAM.steps));
      const poolSize = Number.isInteger(sizeAt) && sizeAt >= 2 && sizeAt < RULES.length[0] && row.dataset.area !== 'all' ?
        Math.min(sizeAt, poolSizeFor(row)) : null;
      return openSet(row, { poolSize, preview: ['loading', 'failed'].includes(params.get(PARAM.load)) ? params.get(PARAM.load) : null });
    }
  }
  await startVisit();
  requestAnimationFrame(() => requestAnimationFrame(() => world.classList.add('settled')));
