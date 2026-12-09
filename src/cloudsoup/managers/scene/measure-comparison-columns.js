  // Measure with the same face, wrapping and numeric features as the cell that will show the text.
  function measureComparisonText(element, lines) {
    var probe = d.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;display:block;inline-size:max-content;';
    probe.textContent = element.textContent.trim();
    element.appendChild(probe);
    var widest = Math.ceil(probe.getBoundingClientRect().width);
    if (lines === 1) {
      probe.remove();
      return { minimum: widest, preferred: widest };
    }
    probe.style.inlineSize = 'min-content';
    var minimum = Math.ceil(probe.getBoundingClientRect().width);
    var height = Math.ceil(parseFloat(getComputedStyle(probe).lineHeight) * lines);
    var lower = minimum;
    while (lower < widest) {
      var middle = Math.floor((lower + widest) / 2);
      probe.style.inlineSize = middle + 'px';
      if (probe.scrollHeight > height) lower = middle + 1;
      else widest = middle;
    }
    probe.remove();
    return { minimum: minimum, preferred: widest };
  }

  function measureCellPadding(element) {
    var style = getComputedStyle(element);
    return parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
  }

  function measureComparisonColumn(head, cells) {
    // Give headings two lines when there is room. Their words may wrap further to keep the table in its frame.
    var heading = measureComparisonText(head, 2);
    var headingPadding = measureCellPadding(head);
    var minimum = heading.minimum + headingPadding;
    var preferred = heading.preferred + headingPadding;
    cells.forEach(function (cell) {
      var text = $('.ty-name, .n, .yn-w, .cell-value > :first-child:not(svg)', cell);
      if (!text) return;
      var flag = $('.flag-mark', cell);
      var widths = measureComparisonText(text, text.matches('.n') ? 1 : 2);
      var condition = $('.cond', cell);
      var conditionWidth = condition ? measureComparisonText(condition, 2).minimum : 0;
      var markerWidth = flag ? flag.getBoundingClientRect().width + parseFloat(getComputedStyle(flag.parentElement).columnGap) : 0;
      var padding = measureCellPadding(cell) + measureCellPadding(text);
      minimum = Math.max(minimum, Math.max(widths.minimum + markerWidth, conditionWidth) + padding);
      preferred = Math.max(preferred, widths.preferred + markerWidth + padding, minimum);
    });
    return { minimum: minimum, preferred: preferred };
  }

