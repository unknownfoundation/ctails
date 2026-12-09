  // Beats use tenths of a second so CSS and the sound cue share the same family duration.
  const TWO_PLACES_AWARDS = [0,14,32,44];
  const THREE_PLACES_AWARDS = [0,10,20,36,46];
  const FOUR_PLACES_AWARDS = [0,9,19,28,42,50];
  const AWARD_TIMINGS = [null,null,TWO_PLACES_AWARDS,THREE_PLACES_AWARDS,FOUR_PLACES_AWARDS];
  const SHARED_SECOND_AWARDS = [0,9,19,36,48];
  const SOLO_AWARDS_WAVE = 8;
  function endAwardTiming(groups) {
    // When a place is shared, its seats take their cue together.
    const sharedSecond = groups.length===THREE_WINNERS && groups[1].seats.length===2 && groups[2].place===FOUR_WINNERS;
    if (sharedSecond) return SHARED_SECOND_AWARDS;
    if (groups.length>1) return AWARD_TIMINGS[groups.length];
    const finish = DATA.shared.awards.durationMs / ms('--award-unit');
    return [0,finish-SOLO_AWARDS_WAVE,finish];
  }


  function selectAwardBeat(timing,index) {
    return timing && {at:timing[index],length:timing[index+1]-timing[index]};
  }
  function startEndCeremony(timing, placeCount, hasWinner) {
    const [allAt, finish] = timing.slice(placeCount);
    end.style.setProperty('--award-all-at',allAt);
    end.style.setProperty('--award-all-length',finish-allAt);
    const unit = ms('--award-unit');
    const duration = narrow.matches ? ms('--winner-moment') : finish * unit;
    const cheerAt = narrow.matches ? 0 : timing[placeCount-1] * unit;
    void end.offsetWidth;
    end.classList.add('end-animated');
    awardFinish = window.setTimeout(finishEndCeremony,duration);
    if (hasWinner) awardCheer = window.setTimeout(()=>{
      if (main.dataset.screen==='end') play('win');
    },cheerAt);
  }

