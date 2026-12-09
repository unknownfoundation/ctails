// A row follows its name link or folds when a press does not select text.
  d.addEventListener('click', function (e) {
    // a row: a click on it that did not end a selection opens or closes it (its button does the same for the keyboard)
    var head = e.target.closest('.row-head');
    if (head && !e.target.closest('a') && !selecting()) { var row = head.closest('.row'); setRow(row, !row.classList.contains('is-open'), true); return; }
    // a service's row: a click on it that did not end a selection follows its name's link
    var svc = e.target.closest(OV_SVC);
    if (svc && !e.target.closest('a, button') && !selecting()) { $(A_OV_NAME, svc).click(); }
  });

