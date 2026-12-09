  // The native reading sheet returns to the footer, or to the bar when opened by address.
  const about = document.getElementById("about");
  const aboutOpen = document.querySelector(".about-open");
  const pageStart = document.querySelector(".fam-item");
  const openAbout = bindReadingSheet({ dialog: about, trigger: aboutOpen, restoreFocus(opener) {
    if (opener === pageStart) pageStart.scrollIntoView({ block: "nearest" });
    giveBack(opener);
  } });
  if (params.get(PARAM.dialog) === "about") openAbout(pageStart);
