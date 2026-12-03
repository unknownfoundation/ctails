  // The search: a simple filter on the names, as one types (or by ?q=, which start.js reads); nothing left shows the
  // empty shelf.
  const find = document.querySelector(".find");
  const q = document.getElementById("q");
  const status = find.querySelector(".find-status");
  const empty = document.getElementById("find-empty");
  const holders = [...document.querySelectorAll("main .sub, main .sec, .gone-by")];
  const years = [...document.querySelectorAll("details.year"), goneBy];
  function filter(raw, animate = true) {
    const t = raw.trim().toLowerCase();
    let found = 0;
    for (const row of rows) { const hit = !t || row.dataset.name.includes(t); row.parentElement.hidden = !hit; if (hit) found++; }
    for (const h of holders) h.toggleAttribute("data-nofind", Boolean(t) && !h.querySelector(ROWS_SHOWN));
    // a folded year with a hit opens while the search lasts, and folds again after it
    for (const y of years) {
      if (t && !y.open && y.querySelector(ROWS_SHOWN)) { y.open = true; y.dataset.findOpened = ""; }
      else if (!t && "findOpened" in y.dataset) { y.open = false; delete y.dataset.findOpened; }
    }
    root.classList.toggle("is-finding", Boolean(t));
    // the status line is always there (its height kept); it says the count in words, or the sentence
    status.textContent = !t ? "" : found ? fillWord(found === 1 ? words.foundOne : words.foundMany, { n: found }) : fillWord(words.none, { q: raw.trim() });
    empty.hidden = !t || found > 0;
    recount(animate);
  }
  find.addEventListener("submit", event => event.preventDefault());
  q.addEventListener("input", () => filter(q.value));
  function clearFilter() { q.value = ""; filter(""); }
  empty.querySelector(".find-clear").addEventListener("click", () => { clearFilter(); q.focus(); });

