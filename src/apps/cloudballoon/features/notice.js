  // Only a loss of saved answers interrupts the quiz and pauses its clock.
  const notice = $(NOTICE);
  const unavailable = $('.storage-unavailable');
  function showNotice() {
    notice.hidden = false;
    if (!notice.open) notice.showModal();
    syncClock();
  }
  function showStorageUnavailable() {
    unavailable.hidden = false;
  }
  if (params.get(PARAM.notice) === '1') showNotice();
  if (params.get(PARAM.notice) === 'unavailable') showStorageUnavailable();
  function dismissNotice() {
    if(notice.open) notice.close();
    notice.hidden = true;
    let target = rows[0];
    if (sitting?.phase === 'question') target = $(STEM, liveCard);
    if (sitting?.phase === 'verdict') target = $(NEXT, liveCard);
    if (sitting?.phase === 'report') target = document.getElementById(end.getAttribute('aria-labelledby'));
    giveBack(target);
    target.scrollIntoView({ block: 'nearest' });
    syncClock();
  }
  $('.storage-unavailable button').addEventListener('click',()=>{
    unavailable.hidden=true;
    dismissNotice();
  });
  $('.notice .btn').addEventListener('click',dismissNotice);
  notice.addEventListener('cancel',event=>{
    event.preventDefault();
    dismissNotice();
  });
