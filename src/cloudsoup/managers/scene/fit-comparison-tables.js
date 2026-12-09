  // Measure with the same face, wrapping and numeric features as the cell that will show the text.
  function comparisonTextWidths(element, lines) {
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

  function comparisonPadding(element) {
    var style = getComputedStyle(element);
    return parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
  }

  function comparisonColumn(head, cells) {
    // Give headings two lines when there is room. Their words may wrap further to keep the table in its frame.
    var heading = comparisonTextWidths(head, 2);
    var headingPadding = comparisonPadding(head);
    var minimum = heading.minimum + headingPadding;
    var preferred = heading.preferred + headingPadding;
    cells.forEach(function (cell) {
      var text = $('.ty-name, .n, .yn-w, .cell-value > :first-child:not(svg)', cell);
      if (!text) return;
      var flag = $('.yn', cell);
      var widths = comparisonTextWidths(text, text.matches('.n') ? 1 : 2);
      var condition = $('.cond', cell);
      var conditionWidth = condition ? comparisonTextWidths(condition, 2).minimum : 0;
      var markerWidth = flag ? flag.getBoundingClientRect().width + parseFloat(getComputedStyle(flag.parentElement).columnGap) : 0;
      var padding = comparisonPadding(cell) + comparisonPadding(text);
      minimum = Math.max(minimum, Math.max(widths.minimum + markerWidth, conditionWidth) + padding);
      preferred = Math.max(preferred, widths.preferred + markerWidth + padding, minimum);
    });
    return { minimum: minimum, preferred: preferred };
  }

  function comparisonWidths(columns, room) {
    var minimum = columns.reduce(function (width, column) { return width + column.minimum; }, 0);
    var preferred = columns.reduce(function (width, column) { return width + column.preferred; }, 0);
    if (room <= minimum) return columns.map(function (column) { return column.minimum; });
    var ratio = preferred > minimum ? Math.min(1, (room - minimum) / (preferred - minimum)) : 1;
    var extra = Math.max(0, room - preferred) / columns.length;
    return columns.map(function (column) {
      return column.minimum + (column.preferred - column.minimum) * ratio + extra;
    });
  }

  function fitTable(frame) {
    var table = $('table', frame);
    var old = $('colgroup', table);
    var scroll = frame.scrollLeft;
    if (old) old.remove();
    table.style.width = '';
    table.style.tableLayout = '';
    if (!frame.clientWidth || getComputedStyle(table.tHead).position === 'absolute') {
      frame.removeAttribute('data-overflows');
      frame.removeAttribute('tabindex');
      return;
    }

    var rows = $$('tbody tr.ty-row', table);
    var columns = Array.from(table.tHead.rows[0].cells, function (head, index) {
      return comparisonColumn(head, rows.map(function (row) { return row.cells[index]; }));
    });
    var widths = comparisonWidths(columns, frame.clientWidth);
    var group = d.createElement('colgroup');
    widths.forEach(function (width) {
      var column = d.createElement('col');
      column.style.width = width + 'px';
      group.appendChild(column);
    });
    table.prepend(group);
    table.style.tableLayout = 'fixed';
    table.style.width = widths.reduce(function (sum, width) { return sum + width; }, 0) + 'px';

    var overflows = frame.scrollWidth > frame.clientWidth;
    if (overflows) {
      frame.setAttribute('data-overflows', '');
      frame.tabIndex = 0;
    } else {
      frame.removeAttribute('data-overflows');
      frame.removeAttribute('tabindex');
    }
    frame.scrollLeft = scroll;
  }

  function fitTables() { $$(TFRAME).forEach(fitTable); }
