  // ---------- a row that opens to a card: the rows under it slide by the card's height ----------
  function setRow(row, open, animate) {
    var btn = $(ROW_BUTTON, row);
    if (row.classList.contains('is-open') === open) return;
    var list = row.closest('.area-view') || main;
    var below = animate ? $$('.rows > li', list).filter(function (li) {
      return li.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING;
    }).concat(foot) : [];
    var before = below.map(function (el) { return el.getBoundingClientRect().top; });
    row.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    below.forEach(function (el, i) {
      var dy = before[i] - el.getBoundingClientRect().top;
      if (!dy) return;
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + dy + 'px)';
      el.getBoundingClientRect();
      el.style.transition = 'transform var(--dur-open) var(--e-out)';
      el.style.transform = '';
      el.addEventListener('transitionend', function off() { el.style.transition = ''; el.removeEventListener('transitionend', off); });
    });
  }
  var isRow = function (el) { return el && el.classList && el.classList.contains('row'); };
  // a press on a thing of the page brings it to the window's top only when it is not wholly in sight already: a group
  // of the overview that stands on the screen stays where it is, and the page does not slide under the reader
  function bring(el, { behavior = 'auto' } = {}) {
    var grp = behavior === 'auto' ? el.closest(GROUP_SQUARE) : null;
    var r = (grp || el).getBoundingClientRect();
    var marks = $(MARKS, view);
    var top = marks && marks.getBoundingClientRect().top <= 0 ? marks.getBoundingClientRect().bottom : 0;
    if (r.top >= top && r.bottom <= window.innerHeight) {
      // nothing moved: a group's plate answers once, so the eye finds it (.is-found)
      if (grp) {
        grp.classList.remove('is-found'); grp.getBoundingClientRect(); grp.classList.add('is-found');
        grp.addEventListener('animationend', function off() { grp.classList.remove('is-found'); grp.removeEventListener('animationend', off); });
      }
      return;
    }
    el.scrollIntoView({ block: 'start', behavior });
  }

  // the current area's row stands in sight in the side column's list on a desktop (an area low in the list).
  // `fresh` (the page's opening): measured from the list's top, so the row lands in one place whatever the order in
  // which the faces, the bar's height and the load arrive; each of those calls it again and the last one wins (it would
  // land a few dozen pixels apart from load to load). A move inside the page keeps the list where the reader left it.
  function revealArea(fresh) {
    var list = $('.side .list'), cur = $('.areas > li.is-current', side);
    if (!list || !cur || narrow.matches) return;
    if (fresh) list.scrollTop = 0;
    var lr = list.getBoundingClientRect(), cr = $(GO_AA, cur).getBoundingClientRect();
    if (cr.top < lr.top || cr.bottom > lr.bottom) list.scrollTop += cr.top - lr.top;
  }
