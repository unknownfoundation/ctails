  // Reports use the latest result of each question, including retried answers.
  function drawReport(result) {
    const view = reportView({ result, questions: sitting.questions, services: servicesInPlay, say, word: say, render: renderSourceLinks, escape: escapeHtml });
    $('.missed', end).innerHTML = view.missed;
    $$('.e-up', end).forEach(element => { put(element, 'end.right', { count: result.right }); });
    put($('.e-miss', end), 'end.review', { count: result.missed.length });
  }
  function showEnd(result, isQuiet) {
    stopClock(); list.replaceChildren();
    world.dataset.state = result.summit ? 'summit' : 'end';
    end.setAttribute('aria-labelledby', result.summit ? 'summit-h' : 'end-h');
    drawReport(result);
    setScore();
    if (!isQuiet) {
      world.classList.add('ending');
      if (result.summit) sound.play('summit', ms('--snd-note'));
      window.scrollTo({ top: 0 }); $(result.summit ? '#summit-h' : '#end-h').focus({ preventScroll: true });
    }
  }
