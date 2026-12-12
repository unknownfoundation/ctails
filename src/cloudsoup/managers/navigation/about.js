  // About reads in the page until the shared binder gives it the native modal behavior.
  const about = $('#about');
  const aboutOpener = $(ABOUT_OPEN);
  const openAbout = bindReadingSheet({
    dialog: about,
    trigger: aboutOpener,
    onOpen: () => {
      closeDrawer(false);
      closeSearch(false);
      root.classList.add('about-opened');
    },
    onClose: () => { root.classList.remove('about-opened'); },
  });
  aboutOpener.hidden = false;
