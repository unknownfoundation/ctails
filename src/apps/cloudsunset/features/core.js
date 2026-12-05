  // The core: what the other parts use: the words and the window the page hands the script (#sunset-words), a day as
  // an index from the window's start, the day the register was checked (the page stands on it and reads no clock), the
  // page's elements every part reads, a day written, how soon a day is, and play(), which starts a class's motion again.
  // the hooks more than one part of the script queries: the script is one bundle, and its core holds what the parts share
  const HERO_HERON = ".hero-heron";
  const ROW = ".row";
  const ROW_NAME = ".row-name";
  const ROW_KNOB = ".row-knob";
  const ROWS = ".rows";
  const ROWS_SHOWN = ".rows > li:not([hidden])";
  const SECTION = ".sec";
  const SUB_GROUP = ".sub";
  const SEC_DRAWING = ".sec-drawing";
  const SUN_DISC = ".sun-disc";
  const SUB_WHEN = ".sub-when";
  const DAY = 86400000;
  const words = JSON.parse(document.getElementById("sunset-words").textContent);
  const start = Date.parse(words.start + "T00:00:00Z");
  const span = words.span;
  const indexOf = (iso) => Math.round((Date.parse(iso + "T00:00:00Z") - start) / DAY);
  const checkedIndex = indexOf(words.checkedOn);
  // the label of the first period from a day: from that day while the period is still ahead of it, else the period's
  // own label as the build wrote it, so a period already passed never reads backwards
  const firstLabel = (el, from, last, own) => { if (from <= last) el.textContent = monthRange(from, last); else el.innerHTML = own; };
  const ends = words.ends_all.map(indexOf);
  const groups = words.groups.map((g, i) => ({ ...g, i, first: indexOf(g.first), last: indexOf(g.last) }));
  const root = document.documentElement;
  const input = document.getElementById("when");
  const backButton = document.getElementById("back");
  const dial = input.closest(".dial");
  const params = REVIEW_QUERY;
  const rows = [...document.querySelectorAll("main .row")];
  // the name the search matches, lower case: the page writes it only on a rename's row, where it holds both names; the
  // others' is their shown name, so it is not written twice
  for (const row of rows) {
    row.dataset.name ??= row.querySelector(ROW_NAME).textContent.toLowerCase();
  }

  const ISO_DAY_LENGTH = 10;   // a day's ISO form, YYYY-MM-DD
  const isoOf = (index) => new Date(start + index * DAY).toISOString().slice(0, ISO_DAY_LENGTH);
  const fillWord = (pattern, slots) => pattern.replace(/\{(\w+)\}/g, (_, key) => slots[key]);
  const dateParts = (index) => {
    const date = new Date(start + index * DAY);
    return { day: date.getUTCDate(), monthIndex: date.getUTCMonth(), month: words.months[date.getUTCMonth()], year: date.getUTCFullYear() };
  };
  const format = (index) => fillWord(words.day, dateParts(index));
  // how soon an end is on a day: the rule of lib/dates.mjs, for the day the dial shows. A period's step is the one of
  // the soonest day an entry can end in it; the first period reaches back to the day shown
  const soonOn = (index, end) => {
    const left = end - index;
    return left <= 0 ? "set" : left <= words.near ? "near" : left <= words.mid ? "mid" : "far";
  };
  const periodSoonOn = (g, index) => (g.last <= index ? "set" : soonOn(index, g.i === 0 ? index + 1 : Math.max(g.first, index + 1)));
  const daysWords = (left) => (left <= 0 ? "" : fillWord(left === 1 ? words.inOneDay : words.inDays, { count: left }));
  const inGroup = (e, g) => e <= g.last && (g.i === 0 || e >= g.first);
  const monthRange = (a, b) => {
    const from = dateParts(a), to = dateParts(b);
    const last = fillWord(words.monthYear, to);
    if (from.year === to.year && from.monthIndex === to.monthIndex) return last;
    const first = from.year === to.year ? from.month : fillWord(words.monthYear, from);
    return fillWord(words.range, { first, last });
  };
  // the one line a screen reader hears when a press moves the day: out of sight, said politely, after the page opens;
  // it stands first in the page, so its hair of a box adds nothing to the page's height
  const SAID = "vh";
  const said = document.createElement("p");
  said.className = SAID; said.setAttribute("aria-live", "polite");
  document.body.prepend(said);
  function tellDay(index) { said.textContent = fillWord(words.asOf, { date: format(index) }); }
  // a class that plays a motion once: taken off and put back so it starts again
  function play(el, cls) {
    el.classList.remove(cls);
    el.getBoundingClientRect();   // the style is worked out between the two, for an SVG drawing too (it has no offsetWidth)
    el.classList.add(cls);
  }
