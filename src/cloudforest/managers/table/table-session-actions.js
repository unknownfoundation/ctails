  // Visibility changes reach the clock through table actions.
  function armPlayClock() {
    window.clearInterval(playingClock);
    playingClock = window.setInterval(() => {
      if (playing?.table?.runningSince != null && !d.hidden) sendPlay('clock');
    }, ms('--second'));
  }
  function sendPlay(type,fields={}) {
    if (!playing?.table || playing.table.endReason || lostTable) return;
    if (motionBusy && type!==ABANDON && !COVER_ACTIONS.includes(type) && !(ANSWER_PRESSES.has(type) && !questionWindow.hidden && !questionWindow.getAnimations().length)) return;
    const action = playing.actions().find(a => a.type === type && Object.entries(fields).every(([k,v]) => a[k] === v));
    if (action) return playing.send(action).catch(showGameProblem);
  }
  function resumePlaying() {
    if (lostTable) { location.reload(); return; }
    const covers = playing.table.covers;
    if (reviewSetup && !d.hidden && covers.includes('away')) return sendPlay('visible');
    if (reviewSetup && covers.includes('sleep')) return sendPlay('wake');
    if (!covers.length) { table.dataset.cover = ''; return; }
    return sendPlay('resume');
  }
  async function visibilityMove() {
    if (lostTable) return;
    await playing.visibility(d.hidden).catch(showGameProblem);
    if (!d.hidden) await resumeAfterRules();
  }
