  // Search counts rise when a match changes. A day change publishes all its numbers before the sun travels.
  let live = false;
  function setCount(el, value, animate = false) {
    if (!el) return;
    const text = String(value);
    if (el.textContent === text) return;
    el.textContent = text;
    if (animate && live) play(el, "is-recount");
    else el.classList.remove("is-recount");
  }

  const shown = (scope) => scope.querySelectorAll(ROWS_SHOWN).length;
  function recount(animate = false) {
    for (const sub of allSubs) setCount(sub.querySelector(".sub-n"), shown(sub), animate);
  }
