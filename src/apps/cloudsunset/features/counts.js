  // Search counts rise when a match changes. A day change publishes all its numbers before the sun travels.
  const YEAR_DIGITS = 4;   // a day's year, in its ISO form
  let live = false;
  function setCount(el, value, animate = false) {
    if (!el) return;
    const text = String(value);
    if (el.textContent === text) return;
    el.textContent = text;
    if (animate && live) play(el, "is-recount");
    else el.classList.remove("is-recount");
  }

  const dated = [...document.querySelectorAll("[data-end]")].map((el) => ({
    el, end: indexOf(el.dataset.end), isNext: Boolean(el.closest(".next-list")),
    days: el.querySelector(".days-left"), label: el.querySelector(".row-when .date-label"),
  }));
  const nextNone = document.querySelector(".next-none");
  const goneBy = document.querySelector(".gone-by");
  const goneByList = goneBy.querySelector(ROWS);
  const goneByWords = goneBy.querySelector(".gone-by-words");
  // the sub-groups whose rows the day moves, each with the rows it holds at the build's day: the quarters of End date
  // set, the years of Shut down, and Version deadlines' rows ahead and its years
  const subsOf = (selector) => [...document.querySelectorAll(selector)].map((sec) => ({
    sec, list: sec.querySelector(ROWS),
    records: [...sec.querySelectorAll(".rows > li")].filter((li) => li.firstElementChild.dataset.end).map((li) => {
      const row = li.firstElementChild;
      return { li, id: row.id, end: indexOf(row.dataset.end), endYear: Number(row.dataset.end.slice(0, YEAR_DIGITS)),
        name: row.dataset.name };
    }),
  }));
  const subs = subsOf("#end-date-set .sub");
  const goneYears = subsOf("#shut-down .sub");
  const versionSubs = subsOf("#version-deadlines .sub");
  const cells = [...document.querySelectorAll(".cell[data-group]")].map((el) => {
    const when = el.querySelector(".cell-when");
    return { el, g: groups.find((g) => g.id === el.dataset.group), n: el.querySelector(".cell-n"), when, ownWhen: when.innerHTML,
      verb: el.querySelector(".cell-in") };
  });
  // each quarter's plate with its period, which gives the plate its step
  const periodPlates = subs.map((sub) => ({ el: sub.sec, g: groups.find((g) => g.id === sub.sec.id) }));
  const countSet = [...document.querySelectorAll('[data-count="gone"]')];
  const nowTexts = [...document.querySelectorAll("[data-now]")];

  const allSubs = [...document.querySelectorAll("main .sub")];
  const shown = (scope) => scope.querySelectorAll(ROWS_SHOWN).length;
  function recount(animate = false) {
    for (const sub of allSubs) setCount(sub.querySelector(".sub-n"), shown(sub), animate);
  }
