  // A native modal makes the rest of the document inert while the question clock is paused.
  let dialog = null, dialogFrom = null;
  function openDialog(id, from) {
    if (dialog) hideDialog();
    dialog = $('#' + id);
    dialogFrom = from || null;
    dialog.showModal();
    if (!$('[autofocus]', dialog)) $('h2', dialog).focus({ preventScroll: true });
    syncClock();
  }
  function hideDialog() {
    if (dialog === set) {
      requestNumber++;
      pageNotices.withdraw(openSet);
      pageNotices.withdraw(startVisit);
    }
    const closing = dialog;
    dialog = null;
    closing.close();
  }
  function returnFromDialog(target) {
    if (!target) return;
    giveBack(target);
    if (target.matches('.verdict-say')) target.scrollIntoView({ block: 'nearest' });
  }
  function closeDialog(back = true) {
    if (!dialog || dialog.id === 'd-away' && isAway) return;
    const from = dialogFrom;
    hideDialog();
    if (back) returnFromDialog(from);
    syncClock();
  }
  function resumeAfterReturn() {
    isAway = false;
    closeDialog();
  }
  $('[data-do="resume"]').addEventListener('click', resumeAfterReturn);
  $$('#d-set, #d-leave, #d-away').forEach(box => {
    box.addEventListener('cancel', event => {
      event.preventDefault();
      if (box.id === 'd-away') resumeAfterReturn();
      else closeDialog();
    });
    box.addEventListener('click', event => {
      if (event.target !== box) return;
      const { left, right, top, bottom } = box.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeDialog();
    });
  });
  $$('[data-do="back"], [data-do="keep"], [data-do="stay"]').forEach(button =>
    { button.addEventListener('click', () => closeDialog()); });
