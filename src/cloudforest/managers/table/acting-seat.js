// The displayed plate follows the scene until its handover lands.
  function paintActingSeat(t,current,gold) {
    const isOutlined = Boolean(gold);
    table.toggleAttribute('data-current-seat',isOutlined);
    for (const seat of seats) {
      if (isOutlined && seat === current) seat.setAttribute('aria-current','true');
      else seat.removeAttribute('aria-current');
    }
    if (isOutlined && !t.question && current.dataset.p !== previousView?.turnSeat) {
      tell(word('announce.turn',{name:nameOf(current)}));
    }
  }
