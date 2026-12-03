  // The native About sheet returns focus to the opening control.
  const about = d.getElementById('about');
  const aboutTrigger = $('[data-opens="about"]');
  const showAbout = bindReadingSheet({dialog:about,trigger:aboutTrigger,
    onOpen:()=>play('sheet'),onClose:()=>play('sheet'),restoreFocus:giveBack,
  });
  d.documentElement.classList.replace('no-js','js');

  function openAbout() {
    if (about.open || !setEl.hidden || questionWindow && !questionWindow.hidden || table.dataset.cover) return;
    return showAbout(aboutTrigger);
  }

  function outsideSheet(event, sheet) {
    if (event.target !== sheet) return false;
    const {left,right,top,bottom} = sheet.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
  }
  $$('[data-close="notice"]').forEach(function (b) { b.addEventListener('click', function () { b.closest('.notice').hidden = true; }); });
  d.addEventListener('visibilitychange', function () {
    if (playing?.table && !playing.table.endReason) visibilityMove();
  });

