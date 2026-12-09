  // ---------- a row that opens to a card: the rows under it slide by the card's height ----------
  function setRowOpen(row, isOpen, isAnimated) {
    var rowButton = $(ROW_BUTTON, row);
    if (row.classList.contains('is-open') === isOpen) return;
    var movement = measureFollowingRows(row, isAnimated);
    row.classList.toggle('is-open', isOpen);
    rowButton.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    animateFollowingRows(movement);
  }
  var isRow = function (element) { return element && element.classList && element.classList.contains('row'); };
  // a press on a thing of the page brings it to the window's top only when it is not wholly in sight already: a group
  // of the overview that stands on the screen stays where it is, and the page does not slide under the reader
  function revealPageTarget(element, { behavior = 'auto' } = {}) {
    var group = behavior === 'auto' ? element.closest(GROUP_SQUARE) : null;
    var bounds = (group || element).getBoundingClientRect();
    var marks = $(MARKS, view);
    var top = marks && marks.getBoundingClientRect().top <= 0 ? marks.getBoundingClientRect().bottom : 0;
    if (bounds.top >= top && bounds.bottom <= window.innerHeight) {
      // nothing moved: a group's plate answers once, so the eye finds it (.is-found)
      if (group) {
        group.classList.remove('is-found'); group.getBoundingClientRect(); group.classList.add('is-found');
        group.addEventListener('animationend', function off() { group.classList.remove('is-found'); group.removeEventListener('animationend', off); });
      }
      return;
    }
    element.scrollIntoView({ block: 'start', behavior });
  }

