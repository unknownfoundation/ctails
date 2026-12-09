  // A stacked table uses its native layout. Only a wide comparison needs fitted columns.
  function applyComparisonWidths(table, widths) {
    var group = d.createElement('colgroup');
    widths.forEach(function (width) {
      var column = d.createElement('col');
      column.style.width = width + 'px';
      group.appendChild(column);
    });
    table.prepend(group);
    table.style.tableLayout = 'fixed';
    table.style.width = widths.reduce(function (sum, width) { return sum + width; }, 0) + 'px';
  }

  function updateComparisonOverflow(frame) {
    var hasOverflow = frame.scrollWidth > frame.clientWidth;
    if (hasOverflow) {
      frame.setAttribute('data-overflows', '');
      frame.tabIndex = 0;
    } else {
      frame.removeAttribute('data-overflows');
      frame.removeAttribute('tabindex');
    }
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
      return measureComparisonColumn(head, rows.map(function (row) { return row.cells[index]; }));
    });
    var widths = allocateComparisonWidths(columns, frame.clientWidth);
    applyComparisonWidths(table, widths);
    updateComparisonOverflow(frame);
    frame.scrollLeft = scroll;
  }

  function fitTables() { $$(COMPARISON_FRAME).forEach(fitTable); }
  window.addEventListener('resize', function () { updateCurrentPanel(); fitTables(); });
