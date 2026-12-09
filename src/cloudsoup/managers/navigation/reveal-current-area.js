  // the current area's row stands in sight in the side column's list on a desktop (an area low in the list).
  // `fresh` (the page's opening): measured from the list's top, so the row lands in one place whatever the order in
  // which the faces, the bar's height and the load arrive; each of those calls it again and the last one wins (it would
  // land a few dozen pixels apart from load to load). A move inside the page keeps the list where the reader left it.
  function revealArea(isOpening) {
    var list = $('.side .list'), currentArea = $('.areas > li.is-current', side);
    if (!list || !currentArea || narrow.matches) return;
    if (isOpening) list.scrollTop = 0;
    var listBounds = list.getBoundingClientRect(), areaBounds = $(AREA_LINK, currentArea).getBoundingClientRect();
    if (areaBounds.top < listBounds.top || areaBounds.bottom > listBounds.bottom) list.scrollTop += areaBounds.top - listBounds.top;
  }

  // while the page is opening, a face that arrives late makes the list's rows taller and the current area's row slides
  // down out of sight: it is brought back each time the list's height changes, until the reader first touches the page
  // or moves inside it (then the list stays where the reader leaves it)
  var isOpeningPage = true;
  function trackOpeningLayout() {
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { fitTables(); if (isOpeningPage) revealArea(true); });
    ['wheel', 'touchstart', 'pointerdown'].forEach(function (eventType) { d.addEventListener(eventType, function () { isOpeningPage = false; }, { once: true, passive: true }); });
    observeKeyboardInput(function () { isOpeningPage = false; });
    var areasList = $('.side .areas');
    if (window.ResizeObserver && areasList) new ResizeObserver(function () { if (isOpeningPage) revealArea(true); }).observe(areasList);
  }
