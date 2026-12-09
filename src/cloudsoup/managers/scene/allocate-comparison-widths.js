  // Extra space first fills each column to its preferred width, then goes to every column equally.
  function allocateComparisonWidths(columns, room) {
    var minimum = columns.reduce(function (width, column) { return width + column.minimum; }, 0);
    var preferred = columns.reduce(function (width, column) { return width + column.preferred; }, 0);
    if (room <= minimum) return columns.map(function (column) { return column.minimum; });
    var ratio = preferred > minimum ? Math.min(1, (room - minimum) / (preferred - minimum)) : 1;
    var extra = Math.max(0, room - preferred) / columns.length;
    return columns.map(function (column) {
      return column.minimum + (column.preferred - column.minimum) * ratio + extra;
    });
  }

