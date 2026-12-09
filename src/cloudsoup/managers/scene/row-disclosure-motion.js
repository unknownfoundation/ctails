  // Read the following rows before disclosure changes their vertical positions.
  function measureFollowingRows(row, isAnimated) {
    var list = row.closest('.area-view') || main;
    var below = isAnimated ? $$('.rows > li', list).filter(function (li) {
      return li.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING;
    }).concat(foot) : [];
    var before = below.map(function (element) { return element.getBoundingClientRect().top; });
    return { below, before };
  }
  function animateFollowingRows({ below, before }) {
    below.forEach(function (element, i) {
      var displacement = before[i] - element.getBoundingClientRect().top;
      if (!displacement) return;
      element.style.transition = 'none';
      element.style.transform = 'translateY(' + displacement + 'px)';
      element.getBoundingClientRect();
      element.style.transition = 'transform var(--dur-open) var(--e-out)';
      element.style.transform = '';
      element.addEventListener('transitionend', function off() { element.style.transition = ''; element.removeEventListener('transitionend', off); });
    });
  }
