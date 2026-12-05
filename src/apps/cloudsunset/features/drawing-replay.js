  // A press plays a drawing again. The scene stays a drawing, not a control: nothing for the keyboard or a screen
  // reader.
  // - The sun in the sky plays its entrance again, the sun alone: the counts stay as they are.
  // - The first two presses each restart the heron’s peck. At the third press it flies
  //   away and is gone until the page is loaded again. The automatic sequence counts as no press.
  // - The foot's sleeping heron wakes and flies away; it is gone until the page is loaded again.
  // - The masthead's logo replays its own sinking sun.
  // - A group's drawing plays its state again at once.
  const logo = document.querySelector(".mh-large .mh-logo"), small = logo && logo.querySelector(".mh-sun");
  const stage = document.querySelector(".sky-stage"), heron = document.querySelector(HERO_HERON), replayDisc = document.querySelector(SUN_DISC);
  let pecks = 0;
  heron.addEventListener("animationend", (e) => { if (e.animationName === "fly-up") heron.classList.add("is-gone"); });
  stage.addEventListener("click", (e) => {
    const h = heron.getBoundingClientRect(), here = !heron.classList.contains("is-off");
    if (here && e.clientX >= h.left && e.clientX <= h.right && e.clientY >= h.top && e.clientY <= h.bottom) {
      if (pecks < 2) {
        pecks += 1;
        play(heron, "is-peck");
      } else {
        heron.classList.remove("is-peck");
        heron.classList.add("is-off");
      }
      return;
    }
    const r = replayDisc.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (dx * dx + dy * dy > (r.width / 2) ** 2 || !root.classList.contains("is-entered")) return;
    play(replayDisc, "is-again");
  });
  replayDisc.addEventListener("animationend", () => replayDisc.classList.remove("is-again"));
  const away = document.querySelector(".close-heron");
  away.addEventListener("click", () => away.classList.add("is-off"));
  away.addEventListener("animationend", (e) => { if (e.animationName === "fly-off") away.classList.add("is-gone"); });
  if (small) {
    logo.addEventListener("click", () => {
      // as on the family's other logos, a press while the sun still sinks starts nothing
      if (!root.classList.contains("is-entered") || logo.classList.contains("is-again")) return;
      logo.classList.add("is-again");
    });
    small.addEventListener("animationend", () => logo.classList.remove("is-again"));
  }
  if ("IntersectionObserver" in window) {
    for (const s of document.querySelectorAll(SEC_DRAWING)) s.addEventListener("click", () => play(s, "is-play"));
  }
