  // An entry's row opens to its card; the card stands under its head, and the rows after it slide
  // down to make room. The knob serves the keyboard and a screen reader; a click anywhere else on the head opens the
  // row only when it did not end a selection, so a name, a date or a line Move to can be selected and copied.
  const FLIP_ROWS = 16;   // the rows after an opening one that slide; those further down are out of sight
  function setOpen(row, open, animate) {
    if (row.classList.contains("is-open") === open) return;
    const item = row.parentElement;
    const siblings = animate ? [...item.parentElement.children] : [];
    const firstFollowing = siblings.indexOf(item) + 1;
    const after = siblings.slice(firstFollowing, firstFollowing + FLIP_ROWS);
    const before = after.map((li) => li.getBoundingClientRect().top);
    row.classList.toggle("is-open", open);
    row.querySelector(ROW_KNOB).setAttribute("aria-expanded", String(open));
    if (!after.length) return;
    after.forEach((li, i) => { li.style.setProperty("--flip", `${before[i] - li.getBoundingClientRect().top}px`); li.classList.add("is-flip"); });
    void document.body.offsetWidth;
    requestAnimationFrame(() => { for (const li of after) li.classList.remove("is-flip"); });
  }
  document.addEventListener("click", (e) => {
    const row = e.target.closest(ROW);
    if (!row || !e.target.closest(".row-head")) return;
    if (!e.target.closest(ROW_KNOB)) {
      if (e.target.closest("a, button") || String(getSelection())) return;
    }
    setOpen(row, !row.classList.contains("is-open"), true);
  });
