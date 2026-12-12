// A tile a period ahead: a press moves the sun to that period's last day.
import { span, indexOf, tellDay } from "../../chronology/core.mjs";
import { moveTo } from "./day-display.mjs";

export function bindPeriodJumps() {
  for (const button of document.querySelectorAll(".cell-press")) {
    const facts = button.previousElementSibling;
    button.querySelector(".cell-facts").prepend(...facts.childNodes, " ");
    facts.remove();
    button.addEventListener("click", () => {
      const to = Math.min(span, indexOf(button.dataset.to));
      moveTo(to); tellDay(to);
    });
    button.hidden = false;
  }
}
