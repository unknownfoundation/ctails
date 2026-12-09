  // About has one body in the document and uses the family binder when scripts are ready.
  const about = $('#d-about');
  const aboutOpen = $('.about-open');
  const openAbout = bindReadingSheet({
    dialog: about, trigger: aboutOpen,
    onOpen() {
      dialog = about;
      dialogFrom = aboutOpen;
      syncClock();
    },
    onClose() {
      if (dialog !== about) return;
      dialog = null;
      syncClock();
    },
    restoreFocus() {
      if (!dialog) returnFromDialog(dialogFrom);
    },
  });
  document.documentElement.classList.add('controls-ready');
