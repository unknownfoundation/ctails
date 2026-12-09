  // The start: the dial shown, the day the address asks for (or the build's) shown and the list settled on it; an
  // address with ?q= lands on the search, its rows under it; #<id> opens that entry. Counts recount from here on, and
  // transitions follow the hand only after the first paint, so an address with ?at= lands without a slide.
  root.classList.add("js", "has-dial");
  bindWrappedSelection(document, window, document.querySelector(".sec-lists"));
  if (window.CTales?.sound) root.classList.add("has-sound");
  dial.hidden = false;
  show(Number(input.value));
  settleList(Number(input.value));
  const addressedSearch = params.get(PARAM.q);
  if (addressedSearch) { q.value = addressedSearch; filter(addressedSearch); }
  function finishOpening() {
    if (addressedSearch && q.value === addressedSearch) finder.scrollIntoView({ block: "start" });
    openFromHash();
    root.classList.add("is-live");
  }
  live = true;
  // The address lands after the browser's own fragment scroll and after fonts have set the row heights.
  const scheduleOpening = () => requestAnimationFrame(() => requestAnimationFrame(finishOpening));
  function landAfterFonts() {
    document.fonts.ready.then(scheduleOpening).catch(error => { console.error("Could not settle the register fonts", error); scheduleOpening(); });
  }
  if (document.readyState === "complete") landAfterFonts();
  else window.addEventListener("load", landAfterFonts, { once: true });
