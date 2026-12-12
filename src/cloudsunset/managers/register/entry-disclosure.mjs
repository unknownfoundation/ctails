// An entry's row opens to its card; the card stands under its head, and the rows after it slide
// down to make room. The knob serves the keyboard and a screen reader; a click anywhere else on the head opens the
// row only when it did not end a selection, so a name, a date or a line Move to can be selected and copied.
import { measureFollowingRows, animateFollowingRows } from "./row-motion.mjs";
import { ROW_KNOB, ROW } from "../../chronology/core.mjs";

export function setOpen(row, isOpen, isAnimated) {
  if (row.classList.contains("is-open") === isOpen) return;
  const motion = measureFollowingRows(row, isAnimated);
  row.classList.toggle("is-open", isOpen);
  row.querySelector(ROW_KNOB).setAttribute("aria-expanded", String(isOpen));
  animateFollowingRows(motion);
}

export function bindEntryDisclosure() {
  document.addEventListener("click", (e) => {
    const row = e.target.closest(ROW);
    if (!row || !e.target.closest(".row-head")) return;
    if (!e.target.closest(ROW_KNOB)) {
      if (e.target.closest("a, button") || String(getSelection())) return;
    }
    setOpen(row, !row.classList.contains("is-open"), true);
  });
}
