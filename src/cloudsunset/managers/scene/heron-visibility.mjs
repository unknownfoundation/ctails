// A deliberate ?peck plays on sight. The natural peck is timed from opening.
import { HERO_HERON, params, PARAM, root, play } from "../../chronology/core.mjs";
import { observeHeronPeck } from "./heron-peck.mjs";

let bird;

const stopPeck = () => bird.classList.remove("is-peck");

let updateHeronVisibility;

export function bindHeronVisibility() {
  bird = document.querySelector(HERO_HERON);
  bird.addEventListener("animationend", (event) => {
    if (event.animationName === "peck-tilt") stopPeck();
  });
  updateHeronVisibility = observeHeronPeck({
    forced: params.has(PARAM.peck),
    awake: () => !bird.classList.contains("is-off") && !bird.classList.contains("is-peck") && !root.hasAttribute("data-dark"),
    schedule: (peck, delay) => window.setTimeout(peck, delay),
    play: () => play(bird, "is-peck"),
    stop: stopPeck,
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      for (const entry of entries) updateHeronVisibility(entry.isIntersecting);
    }).observe(bird);
  } else {
    updateHeronVisibility(true);
  }
}
